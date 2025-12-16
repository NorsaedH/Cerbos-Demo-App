package main

import (
	"context"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/cerbos/cerbos-sdk-go/cerbos"
	auth_pb "github.com/envoyproxy/go-control-plane/envoy/service/auth/v3"
	envoy_type "github.com/envoyproxy/go-control-plane/envoy/type/v3"

	"google.golang.org/genproto/googleapis/rpc/status"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
)

type AuthServer struct {
	httpClient   *http.Client
	cerbosClient *cerbos.GRPCClient
}

func denied(code int32, body string) *auth_pb.CheckResponse {
	return &auth_pb.CheckResponse{
		Status: &status.Status{Code: code},
		HttpResponse: &auth_pb.CheckResponse_DeniedResponse{
			DeniedResponse: &auth_pb.DeniedHttpResponse{
				Status: &envoy_type.HttpStatus{
					Code: envoy_type.StatusCode(code),
				},
				Body: body,
			},
		},
	}
}

func allowed() *auth_pb.CheckResponse {
	return &auth_pb.CheckResponse{
		Status: &status.Status{Code: int32(codes.OK)},
		HttpResponse: &auth_pb.CheckResponse_OkResponse{
			OkResponse: &auth_pb.OkHttpResponse{},
		},
	}
}

func (server *AuthServer) Check(ctx context.Context, request *auth_pb.CheckRequest) (*auth_pb.CheckResponse, error) {

	// Skip authorization for admin tasks and OPTIONS
	if request.Attributes.Request.Http.Method == "OPTIONS" {
		return allowed(), nil
	}
	if strings.HasPrefix(request.Attributes.Request.Http.Path, "/api/_") {
		return allowed(), nil
	}
	if strings.HasPrefix(request.Attributes.Request.Http.Path, "/api/v1/_") {
		return allowed(), nil
	}

	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	response, err := server.AuthorizeRequest(ctx, request)
	if err != nil {
		log.Printf("Authorization error: %v\n", err)
		return denied(http.StatusUnauthorized, "unauthorized"), nil
	}
	log.Printf("Response: %v\n", response)

	if !response {
		return denied(http.StatusUnauthorized, "unauthorized"), nil
	}

	return allowed(), nil
}

func main() {

	port := os.Getenv("PORT")
	if port == "" {
		port = "3001"
	}

	cerbosHost := os.Getenv("CERBOS_HOST")
	if cerbosHost == "" {
		log.Fatalf("CERBOS_HOST is not set")
	}

	cerbosClient, err := cerbos.New(cerbosHost, cerbos.WithPlaintext())
	if err != nil {
		log.Fatalf("Failed to create client: %v", err)
	}

	lis, err := net.Listen("tcp", "0.0.0.0:"+port)

	if err != nil {
		log.Fatalf("failed to listen: %v\n", err)
	}

	defer func(lis net.Listener) {
		if err := lis.Close(); err != nil {
			log.Fatalf("unexpected error: %v", err)
		}
	}(lis)
	log.Printf("listening at %s\n", "0.0.0.0:"+port)

	var opts []grpc.ServerOption
	s := grpc.NewServer(opts...)

	server := &AuthServer{
		httpClient: &http.Client{
			Timeout: time.Second * 10,
		},
		cerbosClient: cerbosClient,
	}
	auth_pb.RegisterAuthorizationServer(s, server)

	defer s.Stop()
	if err := s.Serve(lis); err != nil {
		log.Fatalf("failed to serve: %v\n", err)
	}
}
