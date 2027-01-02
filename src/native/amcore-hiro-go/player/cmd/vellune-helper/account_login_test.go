package main

import (
	"errors"
	"testing"

	amcore "github.com/SyngUp/amcore-hiro-go"
)

type loginDefaultRecorder struct {
	id    string
	calls int
	err   error
}

func (r *loginDefaultRecorder) SetDefault(selector string) error {
	r.calls++
	r.id = selector
	return r.err
}

func TestSelectSignedInAccountMakesNewLoginActive(t *testing.T) {
	mgr := &loginDefaultRecorder{}
	res := amcore.LoginResult{Account: &amcore.AccountInfo{ID: " acct-new "}}
	if err := selectSignedInAccount(mgr, res); err != nil {
		t.Fatal(err)
	}
	if mgr.calls != 1 || mgr.id != "acct-new" {
		t.Fatalf("SetDefault = %q (%d calls), want acct-new once", mgr.id, mgr.calls)
	}
}

func TestSelectSignedInAccountIgnoresMissingAccount(t *testing.T) {
	mgr := &loginDefaultRecorder{}
	if err := selectSignedInAccount(mgr, amcore.LoginResult{}); err != nil {
		t.Fatal(err)
	}
	if err := selectSignedInAccount(mgr, amcore.LoginResult{Account: &amcore.AccountInfo{}}); err != nil {
		t.Fatal(err)
	}
	if mgr.calls != 0 {
		t.Fatalf("SetDefault called %d times for missing account", mgr.calls)
	}
}

func TestSelectSignedInAccountReturnsDefaultError(t *testing.T) {
	want := errors.New("cannot select default")
	mgr := &loginDefaultRecorder{err: want}
	res := amcore.LoginResult{Account: &amcore.AccountInfo{ID: "acct"}}
	if err := selectSignedInAccount(mgr, res); !errors.Is(err, want) {
		t.Fatalf("selectSignedInAccount error = %v, want %v", err, want)
	}
}
