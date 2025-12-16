
# KEYCLOAK
locals {
  keycloak_root_username_secret = "keycloak_root_username"
  keycloak_root_password_secret = "keycloak_root_password"
}
resource "google_service_account" "keycloak_service_account" {
  provider   = google.default
  account_id = "keycloak-service-account"

  display_name = "Keycloak Service Account"
}
module "gcp_secret_manager_keycloak" {
  source = "../../modules/gcp_secret_manager"
  providers = {
    google = google.default
  }

  project_id  = local.project_id
  region      = local.region
  environment = local.environment
  secrets = [
    {
      id    = local.keycloak_root_username_secret,
      data  = var.keycloak_root_username
      group = "keycloak"
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },
    {
      id    = local.keycloak_root_password_secret,
      data  = var.keycloak_root_password
      group = "keycloak"
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    }
  ]
}

resource "google_project_iam_member" "keycloak_sa_roles" {
  for_each = toset([
    "roles/secretmanager.secretAccessor",
    "roles/cloudsql.client"
  ])

  project = local.project_id
  role    = each.key
  member  = "serviceAccount:${google_service_account.keycloak_service_account.email}"
}

resource "random_password" "keycloak_admin_password" {
  length      = 16
  special     = true
  min_lower   = 1
  min_numeric = 1
  min_special = 1
  min_upper   = 1
}

resource "google_sql_database" "keycloak_db" {
  provider = google.default
  name     = "keycloak"
  instance = module.cloudsql_postgres.instance_name
}

resource "google_cloud_run_v2_service" "keycloak" {
  provider            = google.default
  name                = "keycloak"
  location            = local.region
  deletion_protection = false

  lifecycle {
    ignore_changes = [
      labels,
      client,
      client_version,
      template[0].containers[0].image,
      template[0].labels,
      template[0].scaling[0].min_instance_count
    ]
  }


  template {
    service_account = google_service_account.keycloak_service_account.email
    scaling {
      max_instance_count = 1
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [module.cloudsql_postgres.connection_name]
      }
    }




    containers {
      image = "${local.region}-docker.pkg.dev/cerbos-demos-8b19/demos/keycloak:26.1"

      ports {
        container_port = 8080
      }

      resources {
        startup_cpu_boost = true
        limits = {
          "cpu"    = "1"
          "memory" = "1Gi"
        }
      }

      startup_probe {
        failure_threshold = 10
        timeout_seconds   = 1
        period_seconds    = 2
        http_get {
          path = "/"
          port = 8080
        }
      }
      env {
        name  = "KC_BOOTSTRAP_ADMIN_USERNAME"
        value = "admin"
      }

      env {
        name = "KC_BOOTSTRAP_ADMIN_PASSWORD"
        value_source {
          secret_key_ref {
            secret  = "keycloak_admin_password"
            version = "latest"
          }
        }
      }

      env {
        name  = "KC_DB"
        value = "postgres"
      }

      env {
        name  = "KC_DB_URL"
        value = "jdbc:postgresql:///${google_sql_database.keycloak_db.name}?cloudSqlInstance=${module.cloudsql_postgres.connection_name}&socketFactory=com.google.cloud.sql.postgres.SocketFactory&user=${google_service_account.keycloak_service_account.account_id}@${local.project_id}.iam&enableIamAuth=true&password=somepass&cloudSqlRefreshStrategy=lazy&sslmode=disable"
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }

      args = ["start", "--http-enabled=true", "--hostname=https://${local.keycloak_domain}", "--optimized", "--hostname-debug=true", "--cache=local", "--http-port=8080", "--proxy-headers=xforwarded"]

    }



  }



  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [google_project_iam_member.keycloak_sa_roles]
}


resource "google_cloud_run_v2_service_iam_member" "keycloak_invoker" {
  provider = google.default
  location = google_cloud_run_v2_service.keycloak.location
  name     = google_cloud_run_v2_service.keycloak.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_domain_mapping" "keycloak_domain" {
  provider = google.default
  location = local.region
  name     = local.keycloak_domain

  metadata {
    namespace = local.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.keycloak.name
  }
}
