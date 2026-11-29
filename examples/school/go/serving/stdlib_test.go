package serving

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/cangrejometralleta/dove-canon/examples/school/go/app"
	"github.com/cangrejometralleta/dove-canon/examples/school/go/serving/adaptertest"
	"github.com/cangrejometralleta/dove-canon/examples/school/go/transport"
)

var _ transport.Server = StdlibServer{}

func TestStdlibServerAnswersTheSharedContract(t *testing.T) {
	adaptertest.CheckAdapterAnswersTheSameWay(t, StdlibServer{}.BuildHandler)
}

func TestARoutePatternMatchesOnlyItsOwnShape(t *testing.T) {
	if names, matched := MatchRoutePattern("/students/{id}", "/students/%31"); !matched || names["id"] != "1" {
		t.Fatalf("names=%v matched=%v", names, matched)
	}
	for _, path := range []string{"/students/", "/students", "/students/1/", "/student/1"} {
		if _, matched := MatchRoutePattern("/students/{id}", path); matched {
			t.Errorf("%s must not Match", path)
		}
	}
}

func TestUndecodableQueryValuesStillFailPageValidation(t *testing.T) {
	handler := StdlibServer{}.BuildHandler(transport.Libretto{
		Routes: []transport.Route{
			{Method: "GET", Pattern: "/students", Handle: app.AnswerWith(http.StatusOK, func(req transport.Request) (any, error) {
				return app.ReadPageRequest(req)
			})},
		},
		Unknown: func(transport.Request) transport.Response {
			return transport.Response{Status: http.StatusNotFound}
		},
	})

	for _, target := range []string{"/students?page=%ZZ", "/students?size=%ZZ", "/students?page=0&size=%ZZ"} {
		reply := httptest.NewRecorder()
		handler.ServeHTTP(reply, httptest.NewRequest("GET", target, nil))
		if reply.Code != http.StatusBadRequest {
			t.Errorf("%s: wanted 400, got %d (%s)", target, reply.Code, reply.Body.String())
		}
	}

	reply := httptest.NewRecorder()
	handler.ServeHTTP(reply, httptest.NewRequest("GET", "/students?foo=%ZZ&page=0&size=2", nil))
	if reply.Code != http.StatusOK {
		t.Errorf("unknown undecodable key must be ignored: got %d (%s)", reply.Code, reply.Body.String())
	}
}
