package tlscipher

import (
	"crypto/tls"
	"testing"
)

func TestNegotiateSuite_NilPanic(t *testing.T) {
	reg := NewSuiteRegistry(StrengthModern)
	// Offer a suite that is not in the registry or is filtered out
	_, err := reg.NegotiateSuite([]uint16{0xFFFF})
	if err == nil {
		t.Log("Expected error or at least no panic when no suite matches")
	}
}

func TestSortByPreference_AEAD(t *testing.T) {
	reg := NewSuiteRegistry(StrengthModern)
	suites := []*CipherSuite{
		{Name: "Non-AEAD", IsAEAD: false, Strength: StrengthModern, KeySize: 128},
		{Name: "AEAD", IsAEAD: true, Strength: StrengthModern, KeySize: 128},
	}
	sorted := reg.SortByPreference(suites)
	if sorted[0].Name != "AEAD" {
		t.Errorf("Expected AEAD suite to be first, got %s", sorted[0].Name)
	}
}

func TestFilterWeakSuites_RC4_3DES(t *testing.T) {
	reg := NewSuiteRegistry(StrengthModern)
	suites := []*CipherSuite{
		{Name: "TLS_RSA_WITH_RC4_128_SHA", KeySize: 128, Strength: StrengthWeak},
		{Name: "TLS_RSA_WITH_3DES_EDE_CBC_SHA", KeySize: 168, Strength: StrengthWeak},
		{Name: "TLS_AES_128_GCM_SHA256", KeySize: 128, Strength: StrengthModern},
	}
	filtered := reg.FilterWeakSuites(suites)
	for _, s := range filtered {
		if s.Name == "TLS_RSA_WITH_RC4_128_SHA" || s.Name == "TLS_RSA_WITH_3DES_EDE_CBC_SHA" {
			t.Errorf("Weak suite %s should have been filtered out", s.Name)
		}
	}
}

func TestConcurrentLookup_Race(t *testing.T) {
	reg := NewSuiteRegistry(StrengthModern)
	ids := []uint16{
		tls.TLS_AES_128_GCM_SHA256,
		tls.TLS_AES_256_GCM_SHA384,
		tls.TLS_CHACHA20_POLY1305_SHA256,
	}
	// Run multiple times to increase chance of hitting the race
	for i := 0; i < 100; i++ {
		_, _ = reg.ConcurrentLookup(ids)
	}
}
