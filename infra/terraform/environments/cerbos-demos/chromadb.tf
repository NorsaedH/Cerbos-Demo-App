locals {
  chromadb_api_token_secret = "chromadb_api_token"
  chromadb_server_domain    = "chromadb.demo.cerbos.io"
}

resource "random_password" "chromadb_api_token" {
  length      = 32
  special     = true
  min_lower   = 1
  min_numeric = 1
  min_special = 1
  min_upper   = 1
}

resource "google_service_account" "chroma_service_account" {
  provider   = google.default
  account_id = "chromadb-service-account"

  display_name = "ChromaDB Service Account"
}

resource "google_project_iam_member" "chromadb_sa_roles" {
  for_each = toset([
    "roles/secretmanager.secretAccessor",
    "roles/storage.admin"
  ])

  project = local.project_id
  role    = each.key
  member  = "serviceAccount:${google_service_account.chroma_service_account.email}"
}


resource "google_storage_bucket" "chromadb_bucket" {
  provider                    = google.default
  name                        = "${local.project_id}-chromadb-store"
  location                    = "EU"
  uniform_bucket_level_access = true
}


module "gcp_secret_manager_chromedb" {
  source = "../../modules/gcp_secret_manager"
  providers = {
    google = google.default
  }

  project_id  = local.project_id
  region      = local.region
  environment = local.environment
  secrets = [
    {
      id : local.chromadb_api_token_secret,
      group = "chromadb"
      data  = random_password.chromadb_api_token.result
      accessors = [
        "serviceAccount:${google_service_account.chroma_service_account.email}"
      ]
    }
  ]
}




resource "google_cloud_run_v2_service" "chromadb_server" {
  provider            = google.default
  name                = "chromadb"
  location            = local.region
  deletion_protection = false

  lifecycle {
    ignore_changes = [
      labels,
      client,
      client_version,
      template[0].labels,
      template[0].scaling[0].min_instance_count
    ]
  }


  template {
    service_account = google_service_account.chroma_service_account.email
    scaling {
      max_instance_count = 1
    }

    containers {
      name  = "chromadb"
      image = "chromadb/chroma:1.0.15"

      ports {
        container_port = 8000
      }

      resources {
        limits = {
          "cpu"    = "1"
          "memory" = "1Gi"
        }
      }

      startup_probe {
        timeout_seconds   = 2
        period_seconds    = 10
        failure_threshold = 10
        http_get {
          path = "/api/v2/heartbeat"
          port = 8000
        }
      }

      env {
        name = "CHROMA_SERVER_AUTHN_CREDENTIALS"
        value_source {
          secret_key_ref {
            secret  = local.chromadb_api_token_secret
            version = "latest"
          }
        }
      }

      env {
        name  = "CHROMA_SERVER_AUTHN_PROVIDER"
        value = "chromadb.auth.token_authn.TokenAuthenticationServerProvider"
      }

      env {
        name  = "PERSIST_DIRECTORY"
        value = "/db"
      }

      volume_mounts {
        mount_path = "/db"
        name       = "store"
      }
    }

    volumes {
      name = "store"
      gcs {
        bucket    = google_storage_bucket.chromadb_bucket.name
        read_only = false
      }
    }

  }



  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [google_project_iam_member.chromadb_sa_roles]
}


resource "google_cloud_run_v2_service_iam_member" "chromadb_server_invoker" {
  provider = google.default
  location = google_cloud_run_v2_service.chromadb_server.location
  name     = google_cloud_run_v2_service.chromadb_server.name
  role     = "roles/run.invoker"
  # member   = "serviceAccount:${google_service_account.cerbfinance_service_account.email}"
  member = "allUsers"
}

resource "google_cloud_run_domain_mapping" "chromadb_server_domain" {
  provider = google.default
  location = local.region
  name     = local.chromadb_server_domain

  metadata {
    namespace = local.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.chromadb_server.name
  }
}
