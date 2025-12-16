# Build stage
FROM golang:1.24-alpine AS builder

# Add security patches and basic tools
RUN apk update && apk add --no-cache ca-certificates git

# Set working directory
WORKDIR /build
COPY . .

RUN go mod download

# Build arguments for multi-arch support
ARG TARGETARCH
ARG TARGETOS

# Build the application with security flags
RUN CGO_ENABLED=0 go build \
  -ldflags="-w -s -extldflags=-static" \
  -o external-pdp

# Final stage
FROM gcr.io/distroless/static-debian12:nonroot

# Copy CA certificates for HTTPS
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/

# Copy the built binary
COPY --from=builder /build/external-pdp /external-pdp

# Metadata
LABEL org.opencontainers.image.source="https://github.com/cerbos/cerbos-hub-demo" \
  org.opencontainers.image.description="Cerbos External Authorization Proxy" \
  org.opencontainers.image.vendor="Cerbos"

# Run as non-root user (provided by distroless)
USER nonroot:nonroot

# Set the entrypoint
ENTRYPOINT ["/external-pdp"]
