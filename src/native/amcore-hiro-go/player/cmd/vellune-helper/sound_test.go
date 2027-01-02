package main

import (
	"math"
	"testing"
)

func TestAuroraProcessorShapesStereoWidth(t *testing.T) {
	p := &auroraProcessor{width: .5}
	buf := make([]float32, 2*200)
	for i := 0; i < len(buf); i += 2 {
		buf[i], buf[i+1] = .2, -.2
	}
	p.Process(buf, 48000)
	if math.Abs(float64(buf[len(buf)-2])-.1) > .001 || math.Abs(float64(buf[len(buf)-1])+.1) > .001 {
		t.Fatalf("width output = (%v, %v), want (0.1, -0.1)", buf[len(buf)-2], buf[len(buf)-1])
	}
}

func TestAuroraProcessorCompressesAndStaysBounded(t *testing.T) {
	p := &auroraProcessor{width: 1, intensity: 100}
	buf := make([]float32, 2*4800)
	for i := range buf {
		buf[i] = .9
	}
	p.Process(buf, 48000)
	last := float64(buf[len(buf)-1])
	if last >= .9 || last > .98 {
		t.Fatalf("compressed sample = %v, want below input and ceiling", last)
	}
	for _, sample := range buf {
		if math.IsNaN(float64(sample)) || math.IsInf(float64(sample), 0) || math.Abs(float64(sample)) > 1 {
			t.Fatalf("invalid output sample %v", sample)
		}
	}
}
