variable "aws_region" {
  description = "AWS region to deploy the sandbox host"
  type        = string
  default     = "ap-southeast-2"
}

variable "instance_type" {
  description = "EC2 instance type (c7i-flex.large = 2 vCPU, 4GB RAM, free-tier eligible)"
  type        = string
  default     = "c7i-flex.large"
}

variable "my_ip_cidr" {
  description = "Your public IP in CIDR format for SSH lockdown"
  type        = string
}

variable "public_key_path" {
  description = "Path to your local SSH public key"
  type        = string
  default     = "~/.ssh/sadservers-aws.pub"
}
