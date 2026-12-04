output "instance_public_ip" {
  description = "Public IPv4 address of the SadServers host"
  value       = aws_instance.sandbox_host.public_ip
}

output "ssh_command" {
  description = "Ready-to-run SSH command"
  value       = "ssh -i ~/.ssh/sadservers-aws ubuntu@${aws_instance.sandbox_host.public_ip}"
}
