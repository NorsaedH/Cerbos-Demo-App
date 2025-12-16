terraform {
  required_providers {

    github = {
      source = "integrations/github"
    }
    google = {
      source = "hashicorp/google"
    }
  }

  backend "gcs" {
    bucket = "cerbos-infrastructure-terraform-state"
    prefix = "cerbos-demo"
  }
}

provider "github" {
  owner = "cerbos"
  alias = "default"
}


module "terraform_version" {
  source = "../../modules/terraform_version"
}
