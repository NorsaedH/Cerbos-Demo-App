
locals {
  cerbfinance_client_domain              = "cerbfinance.demo.cerbos.io"
  cerbfinance_api_domain                 = "cerbfinance-api.demo.cerbos.io"
  cerbfinance_api_envoy_config_secret_id = "cerbfinance_api_envoy_config"
  cerbos_hub_client_id                   = "cerbos_hub_client_id"
  cerbos_hub_client_secret               = "cerbos_hub_client_secret"
  cerbos_hub_tenant_store_id             = "NJN5ZL8W5OPY"
  cerbos_hub_tenant_store_client_id      = "cerbos_hub_tenant_store_client_id"
  cerbos_hub_tenant_store_client_secret  = "cerbos_hub_tenant_store_client_secret"
  cerbos_deployment_id                   = "C0TLEV4XCTAP"
  openai_key_secret                      = "openai_key"
  cerbfinance_app_realm                  = "cerbfinance"

}


resource "google_sql_database" "cerbfinance_db" {
  provider = google.default
  name     = "cerbfinance"
  instance = module.cloudsql_postgres.instance_name
}


module "gcp_secret_manager_cerbfinance" {
  source = "../../modules/gcp_secret_manager"
  providers = {
    google = google.default
  }

  project_id  = local.project_id
  region      = local.region
  environment = local.environment
  secrets = [
    {
      id    = local.cerbfinance_api_envoy_config_secret_id
      group = "cerbfinance"
      data  = replace(file("./files/envoy-api.yaml"), "$$SERVICE_ACCOUNT$$", google_service_account.cerbfinance_service_account.email),
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },
    {
      id    = local.cerbos_hub_client_id
      group = "cerbfinance"
      data  = var.cerbos_hub_client_id,
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },
    {
      id    = local.cerbos_hub_client_secret
      group = "cerbfinance"
      data  = var.cerbos_hub_client_secret
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },


    {
      id    = local.cerbos_hub_tenant_store_client_id
      group = "cerbfinance"
      data  = var.cerbos_hub_tenant_store_client_id,
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },
    {
      id    = local.cerbos_hub_tenant_store_client_secret
      group = "cerbfinance"
      data  = var.cerbos_hub_tenant_store_client_secret
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    },
    {
      id    = local.openai_key_secret
      group = "cerbfinance"
      data  = var.openai_key
      accessors = [
        "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
      ]
    }
  ]
}


resource "google_service_account" "cerbfinance_service_account" {
  provider   = google.default
  account_id = "cerbfinance-svc"

  display_name = "CerbFinance Service Account"
}
resource "google_project_iam_member" "cerbfinance_sa_roles" {
  provider = google.default
  for_each = toset([
    "roles/secretmanager.secretAccessor",
    "roles/cloudsql.client",
    "roles/cloudsql.instanceUser",
    "roles/storage.admin"
  ])

  project = local.project_id
  role    = each.key
  member  = "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
}


resource "google_cloud_run_v2_service" "cerbfinance_client" {
  provider            = google.default
  name                = "cerbfinance-client"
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
    service_account = google_service_account.cerbfinance_service_account.email
    scaling {
      max_instance_count = 1
    }


    containers {
      image = "${local.region}-docker.pkg.dev/cerbos-demos-8b19/demos/cerbfinance-client:latest"

      ports {
        container_port = 3000
      }

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "512Mi"
        }
      }

      startup_probe {
        failure_threshold     = 2
        initial_delay_seconds = 5
        timeout_seconds       = 5
        period_seconds        = 5
        http_get {
          path = "/"
          port = 3000
        }
      }

    }


  }



  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [google_project_iam_member.cerbfinance_sa_roles]
}


resource "google_cloud_run_v2_service_iam_member" "cerbfinance_client_invoker" {
  provider = google.default
  location = google_cloud_run_v2_service.cerbfinance_client.location
  name     = google_cloud_run_v2_service.cerbfinance_client.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_domain_mapping" "cerbfinance_client_domain" {
  provider = google.default
  location = local.region
  name     = local.cerbfinance_client_domain

  metadata {
    namespace = local.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.cerbfinance_client.name
  }
}


### API Gateway

resource "google_cloud_run_v2_service" "cerbfinance_api_gateway" {
  provider            = google.default
  name                = "cerbfinance-api-gateway"
  location            = local.region
  deletion_protection = false

  lifecycle {
    ignore_changes = [
      labels,
      client,
      client_version,
      template[0].labels,
      template[0].containers[0].image,
      template[0].containers[1].image,
      # template[0].containers[2].image, dont ignore cerbos version
      template[0].containers[3].image,
      template[0].scaling[0].min_instance_count
    ]
  }


  template {
    service_account  = google_service_account.cerbfinance_service_account.email
    session_affinity = true
    scaling {
      max_instance_count = 1
    }


    containers {
      name  = "envoy"
      image = "${local.region}-docker.pkg.dev/cerbos-demos-8b19/demos/envoy-with-json:latest"

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "512Mi"
        }
      }

      volume_mounts {
        mount_path = "/etc/envoy"
        name       = "envoy-config"
      }

      volume_mounts {
        mount_path = "/cloudsql"
        name       = "cloudsql"
      }

      startup_probe {
        failure_threshold     = 10
        initial_delay_seconds = 5
        timeout_seconds       = 5
        period_seconds        = 5
        tcp_socket {
          port = 8080
        }
      }
    }

    containers {
      name  = "cerbos-envoy-proxy"
      image = "${local.region}-docker.pkg.dev/cerbos-demos-8b19/demos/cerbos-envoy-proxy:latest"

      startup_probe {
        failure_threshold     = 10
        initial_delay_seconds = 5
        timeout_seconds       = 5
        period_seconds        = 5
        tcp_socket {
          port = 3001
        }
      }
      env {
        name  = "PORT"
        value = "3001"
      }
      env {
        name  = "CERBOS_HOST"
        value = "127.0.0.1:3593"
      }

      env {
        name  = "SERVER_HOST"
        value = "http://127.0.0.1:8081"
      }

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "512Mi"
        }
      }
    }

    containers {
      name  = "cerbos"
      image = "cerbos/cerbos:0.46.0"
      args = ["server",
        "--set=audit.enabled=true",
        "--set=audit.backend=hub",
        "--set=audit.hub.storagePath=/tmp",
        "--set=server.adminAPI.enabled=true",
        "--set=server.adminAPI.adminCredentials.username=cerbos",
        "--set=server.adminAPI.adminCredentials.passwordHash=JDJ5JDEwJE5HYnk4cTY3VTE1bFV1NlR2bmp3ME9QOXdXQXFROGtBb2lWREdEY2xXbzR6WnoxYWtSNWNDCgo=",
        "--set=engine.lenientScopeSearch=true",
      "--log-level=debug"]

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "512Mi"
        }
      }

      startup_probe {
        timeout_seconds   = 1
        period_seconds    = 5
        failure_threshold = 10
        tcp_socket {
          port = 3593
        }
      }
      env {
        name  = "CERBOS_HUB_DEPLOYMENT_ID"
        value = local.cerbos_deployment_id
      }
      env {
        name = "CERBOS_HUB_CLIENT_ID"
        value_source {
          secret_key_ref {
            secret  = local.cerbos_hub_client_id
            version = "latest"
          }
        }
      }
      env {
        name = "CERBOS_HUB_CLIENT_SECRET"
        value_source {
          secret_key_ref {
            secret  = local.cerbos_hub_client_secret
            version = "latest"
          }
        }
      }
      env {
        name  = "CERBOS_NO_TELEMETRY"
        value = 1
      }
    }

    containers {
      name  = "cerbfinance-server"
      image = "${local.region}-docker.pkg.dev/cerbos-demos-8b19/demos/cerbfinance-server:latest"


      env {
        name  = "SERVER_PORT"
        value = "8081"
      }

      env {
        name  = "SERVER_BASE_URL"
        value = "https://${local.cerbfinance_api_domain}"
      }

      env {
        name  = "CERBOS_HOST"
        value = "127.0.0.1:3593"
      }

      env {
        name  = "MCP_HOST"
        value = "https://${local.cerbfinance_api_domain}/api"
      }


      env {
        name  = "CHROMA_ENDPOINT"
        value = "https://chromadb.demo.cerbos.io"
      }

      env {
        name = "CHROMA_API_TOKEN"
        value_source {
          secret_key_ref {
            secret  = local.chromadb_api_token_secret
            version = "latest"
          }
        }
      }

      env {
        name = "OPENAI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = local.openai_key_secret
            version = "latest"
          }
        }
      }

      env {
        name  = "KEYCLOAK_BASE_URL"
        value = "https://${local.keycloak_domain}"
      }

      env {
        name  = "KEYCLOAK_MASTER_REALM"
        value = "master"
      }

      env {
        name  = "KEYCLOAK_MASTER_CLIENT_ID"
        value = "admin-cli"
      }

      env {
        name  = "KEYCLOAK_APP_REALM"
        value = "cerbfinance"
      }

      env {
        name  = "KEYCLOAK_APP_CLIENT_ID"
        value = "webapp"
      }

      env {
        name = "KEYCLOAK_USERNAME"
        value_source {
          secret_key_ref {
            secret  = local.keycloak_root_username_secret
            version = "latest"
          }
        }
      }

      env {
        name = "KEYCLOAK_PASSWORD"
        value_source {
          secret_key_ref {
            secret  = local.keycloak_root_password_secret
            version = "latest"
          }
        }
      }

      env {
        name = "KEYCLOAK_PASSWORD"
        value_source {
          secret_key_ref {
            secret  = local.keycloak_root_password_secret
            version = "latest"
          }
        }
      }

      env {
        name = "CERBOS_HUB_CLIENT_ID"
        value_source {
          secret_key_ref {
            secret  = local.cerbos_hub_tenant_store_client_id
            version = "latest"
          }
        }
      }

      env {
        name = "CERBOS_HUB_CLIENT_SECRET"
        value_source {
          secret_key_ref {
            secret  = local.cerbos_hub_tenant_store_client_secret
            version = "latest"
          }
        }
      }

      env {
        name  = "CERBOS_HUB_STORE_ID"
        value = local.cerbos_hub_tenant_store_id
      }

      env {
        name  = "DATABASE_URL"
        value = "postgresql://${google_service_account.cerbfinance_service_account.account_id}@${local.project_id}.iam@localhost/${google_sql_database.cerbfinance_db.name}?host=/app&schema=public&connection_limit=1"
      }

      env {
        name  = "CLOUD_SQL_CONNECTION_NAME"
        value = module.cloudsql_postgres.connection_name
      }
      env {
        name  = "CLOUD_SQL_DATABASE"
        value = google_sql_database.cerbfinance_db.name
      }
      env {
        name  = "CLOUD_SQL_USER"
        value = "${google_service_account.cerbfinance_service_account.account_id}@${local.project_id}.iam"
      }

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "512Mi"
        }
      }


      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }


      startup_probe {
        failure_threshold     = 10
        initial_delay_seconds = 10
        timeout_seconds       = 5
        period_seconds        = 5
        http_get {
          path = "/health"
          port = 8081
        }
      }
    }


    volumes {
      name = "envoy-config"
      secret {
        secret = local.cerbfinance_api_envoy_config_secret_id
        items {
          version = "latest"
          path    = "envoy.yaml"
        }
      }
    }
    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [module.cloudsql_postgres.connection_name]
      }
    }


  }



  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [google_project_iam_member.cerbfinance_sa_roles, module.gcp_secret_manager]
}


resource "google_cloud_run_v2_service_iam_member" "cerbfinance_api_invoker" {
  provider = google.default
  location = google_cloud_run_v2_service.cerbfinance_api_gateway.location
  name     = google_cloud_run_v2_service.cerbfinance_api_gateway.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}


resource "google_cloud_run_domain_mapping" "cerbfinance_api_gateway_domain" {
  provider = google.default
  location = local.region
  name     = local.cerbfinance_api_domain

  metadata {
    namespace = local.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.cerbfinance_api_gateway.name
  }
}
