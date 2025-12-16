resource "random_id" "db_name_suffix" {
  byte_length = 4
}

resource "google_sql_database_instance" "instance" {
  name             = "${var.db_instance_name}-${random_id.db_name_suffix.hex}"
  database_version = var.db_version
  project          = var.project_id
  region           = var.region


  timeouts {
    create = "45m"
  }

  settings {
    edition = var.db_edition
    tier    = var.db_instance_tier

    backup_configuration {
      enabled = true

      backup_retention_settings {
        retained_backups = var.num_retained_backups
      }
    }
    maintenance_window {
      day  = 7
      hour = 8
    }
    insights_config {
      query_insights_enabled  = true
      query_string_length     = 4500
      record_application_tags = true
    }

    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }

    database_flags {
      name  = "log_lock_waits"
      value = "on"
    }

    database_flags {
      name  = "max_connections"
      value = 100
    }

    database_flags {
      name  = "log_checkpoints"
      value = "on"
    }

    database_flags {
      name  = "log_connections"
      value = "on"
    }

    database_flags {
      name  = "log_disconnections"
      value = "on"
    }

    database_flags {
      name  = "log_duration"
      value = "on"
    }

    database_flags {
      name  = "log_temp_files"
      value = "0"
    }
  }


  deletion_protection = true
}


resource "random_password" "postgres_password" {
  length      = 16
  special     = true
  min_lower   = 1
  min_numeric = 1
  min_special = 1
  min_upper   = 1
}


resource "random_password" "pgreadonly_password" {
  length      = 16
  special     = true
  min_lower   = 1
  min_numeric = 1
  min_special = 1
  min_upper   = 1
}

resource "google_sql_user" "pgreadonly" {
  name                = "pgreadonly"
  instance            = google_sql_database_instance.instance.name
  password_wo         = random_password.pgreadonly_password.result
  password_wo_version = 1
}

resource "google_sql_user" "iam_users" {
  for_each = toset(var.iam_users)

  name     = each.key
  instance = google_sql_database_instance.instance.name
  type     = "CLOUD_IAM_USER"
}


resource "google_sql_user" "iam_service_accounts" {
  for_each = toset(var.iam_service_accounts)

  name     = each.key
  instance = google_sql_database_instance.instance.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}
