variable "project_name" {
  type = string
}


variable "org_id" {
  type    = string
  default = "784173052436"
}

variable "billing_account" {
  type    = string
  default = "011A44-7200C7-66B86D"
}

variable "activate_apis" {
  type    = set(string)
  default = ["compute.googleapis.com"]
}

variable "environment" {
  type = string
}
