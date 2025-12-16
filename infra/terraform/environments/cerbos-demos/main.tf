
module "gcp_project" {
  source       = "../../modules/gcp_project"
  project_name = "cerbos-demos"
  activate_apis = [
    "compute.googleapis.com",
    "sqladmin.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "iamcredentials.googleapis.com"
  ]
  environment = local.environment

}

locals {
  region          = "europe-west4"
  project_id      = module.gcp_project.project_id
  environment     = "demo"
  keycloak_domain = "auth.demo.cerbos.io"
  github_wif_sa   = module.gh_ci.gh_sa_member
}

provider "google" {
  project = module.gcp_project.project_id
  region  = local.region
  alias   = "default"
}

module "gh_ci" {
  source = "../../modules/gh_ci"
  providers = {
    google = google.default
    github = github.default
  }

  environment  = local.environment
  github_owner = "cerbos"
  github_repo  = "cerbos-hub-demo"

  project_id = local.project_id
}


module "cloudsql_postgres" {
  source = "../../modules/cloudsql_postgres"
  providers = {
    google = google.default
  }


  db_instance_name = "cerbos-demos"
  project_id       = local.project_id
  region           = local.region
  environment      = local.environment
  iam_service_accounts = [
    trimsuffix(google_service_account.keycloak_service_account.email, ".gserviceaccount.com"),
    trimsuffix(google_service_account.cerbfinance_service_account.email, ".gserviceaccount.com"),
  ]

}

module "artifact_registry" {
  source = "../../modules/artifact_registry"
  providers = {
    google = google.default
  }

  project_id = local.project_id
  region     = local.region
  registry_users = [
    {
      member = local.github_wif_sa
      roles  = ["roles/artifactregistry.writer"]
    },
  ]
}


module "gcp_secret_manager" {
  source = "../../modules/gcp_secret_manager"
  providers = {
    google = google.default
  }

  project_id  = local.project_id
  region      = local.region
  environment = local.environment
  secrets = [
    {
      id        = "db_postgres_password"
      group     = "db"
      data      = module.cloudsql_postgres.postgres_password
      accessors = []
    },
    {
      id        = "db_pgreadonly_password"
      group     = "db"
      data      = module.cloudsql_postgres.pgreadonly_password
      accessors = []
    },
    {
      id    = "keycloak_admin_password"
      group = "keycloak"
      data  = random_password.keycloak_admin_password.result
      accessors = [
        "serviceAccount:${google_service_account.keycloak_service_account.email}"
      ]
    }
  ]
}

