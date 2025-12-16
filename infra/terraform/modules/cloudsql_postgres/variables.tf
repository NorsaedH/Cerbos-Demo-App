variable "db_availability_type" {
  type    = string
  default = "REGIONAL"
}

variable "db_instance_name" {
  type = string
}

variable "db_edition" {
  type    = string
  default = "ENTERPRISE"
}

variable "db_instance_tier" {
  type    = string
  default = "db-f1-micro"
}

variable "disk_size" {
  type    = number
  default = 10
}


variable "environment" {
  type = string
}

variable "max_connections" {
  type    = number
  default = 128
}

variable "num_retained_backups" {
  type    = number
  default = 7
}

variable "project_id" {
  type = string
}

variable "region" {
  type    = string
  default = "europe-west6"
}

variable "db_version" {
  type    = string
  default = "POSTGRES_17"
}

variable "iam_users" {
  type    = list(string)
  default = ["alex@cerbos.dev"]
}

variable "iam_service_accounts" {
  type    = list(string)
  default = []
}
