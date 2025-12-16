variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "registry_users" {
  type = list(object({
    member = string
    roles  = set(string)
  }))
}

variable "immutable_tags" {
  type    = bool
  default = false
}
