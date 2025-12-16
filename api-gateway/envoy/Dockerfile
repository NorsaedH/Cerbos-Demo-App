# Use a specific version of envoyproxy for reproducibility
FROM envoyproxy/envoy:v1.33-latest

# Copy the envoy configuration and entry script
COPY ./envoy.yaml /tmpl/envoy.yaml.tmpl
COPY ./envoy-entry.sh /
RUN chmod 500 /envoy-entry.sh

# Copy the docker entrypoint script and set permissions
COPY docker-entrypoint.sh /
RUN chmod 500 /docker-entrypoint.sh

# Install gettext for environment variable substitution
RUN apt-get update && apt-get install -y gettext ca-certificates && apt-get clean

# Set the entrypoint for the container
ENTRYPOINT ["/docker-entrypoint.sh"]
