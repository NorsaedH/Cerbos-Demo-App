module "project-factory" {
  source  = "terraform-google-modules/project-factory/google"
  version = "~> 18.0"

  random_project_id       = true
  name                    = var.project_name
  org_id                  = var.org_id
  billing_account         = var.billing_account
  default_service_account = "deprivilege"

  labels = {
    "environment" = var.environment
  }

  activate_apis = var.activate_apis

  deletion_policy = "DELETE"
}
