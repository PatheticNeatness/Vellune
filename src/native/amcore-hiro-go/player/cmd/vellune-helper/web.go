package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/SyngUp/amcore-hiro-go/ampapi"
)

type webRequest struct {
	Path           string `json:"path"`
	MediaUserToken string `json:"mediaUserToken"`
	DeveloperToken string `json:"developerToken"`
}

type webResponse struct {
	Body           json.RawMessage `json:"body,omitempty"`
	Error          string          `json:"error,omitempty"`
	Status         int             `json:"status,omitempty"`
	DeveloperToken string          `json:"developerToken,omitempty"`
}

// cmdWebGet serves Vellune's web-player API calls. Apple's public web-player
// developer JWT is discovered and refreshed by ampapi; the media-user-token
// comes from Vellune's Apple web login. The request is read from stdin so the
// user token never appears in the process command line.
func cmdWebGet(ctx context.Context, args []string) error {
	if len(args) != 0 {
		return errUsage
	}
	var req webRequest
	dec := json.NewDecoder(io.LimitReader(os.Stdin, 32*1024))
	if err := dec.Decode(&req); err != nil {
		return errors.New("invalid web request")
	}
	if !validWebPath(req.Path) || strings.TrimSpace(req.MediaUserToken) == "" {
		return errors.New("invalid web request")
	}

	developer := strings.TrimSpace(req.DeveloperToken)
	client := ampapi.NewClient(ampapi.Config{
		DeveloperTokenProvider: func(_ context.Context, force bool) (string, time.Time, error) {
			// An empty token falls back to ampapi's web-player scrape. Let the
			// helper refresh an expiring or rejected cached token as well.
			if force || developer == "" {
				return "", time.Time{}, nil
			}
			exp, ok := ampapi.ParseJWTExpiry(developer)
			if !ok || time.Until(exp) < 5*time.Minute {
				return "", time.Time{}, nil
			}
			return developer, exp, nil
		},
	})
	body, _, err := client.DoRaw(ctx, ampapi.RequestOptions{
		Method:         "GET",
		PathOrURL:      req.Path,
		MediaUserToken: strings.TrimSpace(req.MediaUserToken),
	})
	result := webResponse{}
	if tok, ok := client.CachedDeveloperToken(); ok {
		result.DeveloperToken = tok
	}
	if err != nil {
		var reqErr ampapi.RequestError
		if errors.As(err, &reqErr) {
			result.Status = reqErr.StatusCode
		}
		result.Error = err.Error()
	} else {
		result.Body = json.RawMessage(body)
	}
	enc := json.NewEncoder(os.Stdout)
	enc.SetEscapeHTML(false)
	return enc.Encode(result)
}

// validWebPath keeps this proxy on the same two API namespaces the UI uses.
// ampapi still enforces Apple's API hosts and redirect protections.
func validWebPath(path string) bool {
	if len(path) == 0 || len(path) > 8192 {
		return false
	}
	if strings.ContainsAny(path, "\\#") {
		return false
	}
	if !strings.HasPrefix(path, "/v1/me/") && !strings.HasPrefix(path, "/v1/catalog/") {
		return false
	}
	u, err := url.Parse(path)
	if err != nil || u.IsAbs() || u.Host != "" || !strings.HasPrefix(u.Path, "/v1/") {
		return false
	}
	for _, segment := range strings.Split(u.Path, "/") {
		if segment == ".." {
			return false
		}
	}
	return true
}
