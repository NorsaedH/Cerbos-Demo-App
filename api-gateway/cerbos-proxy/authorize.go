package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/cerbos/cerbos-sdk-go/cerbos"
	auth_pb "github.com/envoyproxy/go-control-plane/envoy/service/auth/v3"
	"github.com/golang-jwt/jwt/v5"
)

// AuthorizeRequest handles the authorization request to the PDP
func (server *AuthServer) AuthorizeRequest(ctx context.Context, request *auth_pb.CheckRequest) (bool, error) {

	// Extract user ID and roles from authorization header
	userId, userRoles, err := extractUserInfoFromBearer(request.Attributes.Request.Http.Headers["authorization"])
	if err != nil {
		log.Printf("Failed to extract user info: %v\n", err)
		return false, err
	}

	log.Printf("Path: %v\n", request.Attributes.Request.Http.Path)
	log.Printf("User: %s, Roles: %v\n", userId, userRoles)
	log.Printf("Sending request to PDP")

	// Create principal with extracted roles
	principal := cerbos.NewPrincipal(userId).WithRoles(userRoles...)

	// Using the path as the resource ID for demos
	allowed, err := server.cerbosClient.IsAllowed(
		ctx,
		principal,
		cerbos.NewResource("gateway::route", request.Attributes.Request.Http.Path).WithAttributes(map[string]any{
			"uri":      fmt.Sprint(request.Attributes.Request.Http.Scheme, "://", request.Attributes.Request.Http.Host, request.Attributes.Request.Http.Path),
			"schema":   request.Attributes.Request.Http.Scheme,
			"hostname": request.Attributes.Request.Http.Host,
			"path":     request.Attributes.Request.Http.Path,
			"ip":       request.Attributes.Request.Http.Headers["x-forwarded-for"],
		}),
		request.Attributes.Request.Http.Method,
	)

	logDecision(principal, cerbos.NewResource("gateway::route", request.Attributes.Request.Http.Path), request.Attributes.Request.Http.Method, allowed)

	if err != nil {
		log.Fatalf("Failed to check permission: %v", err)
	}

	log.Printf("PDP Decision: %v\n", allowed)

	return allowed, nil
}

// extractUserInfoFromBearer extracts the user ID and roles from the Bearer token
func extractUserInfoFromBearer(authHeader string) (string, []string, error) {
	if authHeader == "" {
		return "", nil, fmt.Errorf("authorization header missing")
	}

	// Check if it's a Bearer token
	parts := strings.Split(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		return "", nil, fmt.Errorf("invalid authorization header format")
	}

	tokenString := parts[1]

	// Parse the JWT token without validation
	parser := jwt.NewParser()
	token, _, err := parser.ParseUnverified(tokenString, jwt.MapClaims{})
	if err != nil {
		return "", nil, fmt.Errorf("failed to parse token: %v", err)
	}

	// Extract claims
	if claims, ok := token.Claims.(jwt.MapClaims); ok {
		// Extract user ID - username first, then sub
		var userId string
		if username, ok := claims["preferred_username"].(string); ok {
			userId = username
		} else if sub, ok := claims["sub"].(string); ok {
			userId = sub
		} else {
			return "", nil, fmt.Errorf("subject claim (sub) missing in token")
		}

		// Extract roles using azp claim
		var userRoles []string
		if azp, azpExists := claims["azp"].(string); azpExists {
			if rolesData, rolesExist := claims["roles"]; rolesExist {
				// roles is a map where keys are client IDs and values are arrays of roles
				if rolesMap, ok := rolesData.(map[string]interface{}); ok {
					if clientRoles, clientExists := rolesMap[azp]; clientExists {
						if rolesList, ok := clientRoles.([]interface{}); ok {
							for _, role := range rolesList {
								if roleStr, ok := role.(string); ok {
									userRoles = append(userRoles, roleStr)
								}
							}
						}
					}
				}
			}
		}

		// Fallback to "USER" role if no roles found
		if len(userRoles) == 0 {
			userRoles = []string{"USER"}
			log.Printf("No roles found in JWT for user %s, using fallback role: USER", userId)
		}

		return userId, userRoles, nil
	}

	return "", nil, fmt.Errorf("invalid token claims")
}

type AuditLogEntry struct {
	Ts           time.Time `json:"ts"`
	Location     string    `json:"location"`
	PrincipalID  string    `json:"principalId"`
	ResourceKind string    `json:"resourceKind"`
	ResourceID   string    `json:"resourceId"`
	Action       string    `json:"action"`
	Allowed      bool      `json:"allowed"`
	Scope        *string   `json:"scope,omitempty"`
}

func logDecision(principal *cerbos.Principal, resource *cerbos.Resource, action string, allowed bool) {

	serverHost := os.Getenv("SERVER_HOST")
	if serverHost == "" {
		log.Fatalf("SERVER_HOST is not set")
	}

	entry := &AuditLogEntry{
		Ts:           time.Now(),
		Location:     "api-gateway",
		PrincipalID:  principal.ID(),
		ResourceKind: resource.Kind(),
		ResourceID:   resource.ID(),
		Action:       action,
		Allowed:      allowed,
	}

	jsonData, err := json.Marshal(entry)
	if err != nil {
		log.Printf("Failed to marshal audit log: %v", err)
		// Don't fail the request if audit logging fails
	} else {
		// Send the audit log asynchronously
		go func() {
			req, err := http.NewRequest("POST", fmt.Sprintf("%s/api/_/usage", serverHost), bytes.NewBuffer(jsonData))
			req.Header.Set("Content-Type", "application/json")
			if err != nil {
				log.Printf("Failed to create audit log request: %v", err)
				return
			}

			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				log.Printf("Failed to send audit log: %v", err)
				return
			}
			defer resp.Body.Close()

			if resp.StatusCode != http.StatusOK {
				log.Printf("Audit log request failed with status: %d", resp.StatusCode)
			}
		}()
	}

	log.Printf("Logging decision: %v\n", entry)
}
