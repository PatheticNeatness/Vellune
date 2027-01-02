package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"math"
	"strings"

	"github.com/SyngUp/amcore-hiro-go/player"
	"github.com/SyngUp/amcore-hiro-go/player/audio"
)

type velluneSound struct {
	Mode      string         `json:"mode"`
	PreampDB  float64        `json:"preampDb"`
	Bands     []audio.EQBand `json:"bands"`
	Width     *float64       `json:"width"`
	Intensity float64        `json:"intensity"`
}

// applyVelluneDSP installs sound processing supplied by Vellune. The helper
// owns no user interface or persistence; it only applies the active snapshot.
// Bit-perfect playback stays untouched and reports ErrBitPerfect as bypassed.
func applyVelluneDSP(engine *player.Engine, raw []byte) error {
	if len(bytes.TrimSpace(raw)) == 0 {
		return nil
	}
	var cfg velluneSound
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return errors.New("invalid sound processing settings")
	}
	mode := strings.ToLower(strings.TrimSpace(cfg.Mode))
	if mode == "" || mode == "off" {
		return ignoreBitPerfect(engine.SetDSP(player.DSPConfig{}))
	}
	eq := audio.Equalizer{PreampDB: cfg.PreampDB, Bands: cfg.Bands}
	if err := eq.Validate(); err != nil {
		return errors.New("invalid sound processing settings")
	}
	dsp := player.DSPConfig{Equalizer: eq}
	if mode == "aurora" {
		width := 1.0
		if cfg.Width != nil {
			width = *cfg.Width
		}
		width = math.Max(.4, math.Min(1.6, width))
		intensity := math.Max(0, math.Min(100, cfg.Intensity))
		dsp.NewProcessor = func() audio.Processor {
			return &auroraProcessor{width: width, intensity: intensity}
		}
	} else if mode != "classic" {
		return errors.New("invalid sound processing settings")
	}
	return ignoreBitPerfect(engine.SetDSP(dsp))
}

func ignoreBitPerfect(err error) error {
	if errors.Is(err, player.ErrBitPerfect) {
		return nil
	}
	return err
}

// auroraProcessor provides Vellune's portable Aurora shaping stage: linked
// stereo width, a soft-knee peak compressor and a final soft limiter. The
// time-varying gain is shared by both channels so the stereo centre stays put.
type auroraProcessor struct {
	width     float64
	intensity float64
	rate      int
	envelope  float64
	attack    float64
	release   float64
}

func (p *auroraProcessor) Reset() {
	p.rate = 0
	p.envelope = 0
}

func (p *auroraProcessor) Process(samples []float32, rate int) {
	if rate <= 0 {
		return
	}
	if rate != p.rate {
		p.rate = rate
		p.attack = math.Exp(-1 / (.005 * float64(rate)))
		p.release = math.Exp(-1 / (.15 * float64(rate)))
	}
	ratio := 1 + p.intensity*.02
	makeup := 1 + p.intensity*.0012
	const threshold = .22
	for i := 0; i+1 < len(samples); i += 2 {
		left := float64(samples[i])
		right := float64(samples[i+1])
		mid := .5 * (left + right)
		side := .5 * (left - right) * p.width
		left, right = mid+side, mid-side
		peak := math.Max(math.Abs(left), math.Abs(right))
		if peak > p.envelope {
			p.envelope = p.attack*p.envelope + (1-p.attack)*peak
		} else {
			p.envelope = p.release*p.envelope + (1-p.release)*peak
		}
		gain := makeup
		if p.envelope > threshold {
			gain *= math.Pow(p.envelope/threshold, 1/ratio-1)
		}
		left *= gain
		right *= gain
		if left > .98 || left < -.98 {
			left = math.Tanh(left)
		}
		if right > .98 || right < -.98 {
			right = math.Tanh(right)
		}
		samples[i], samples[i+1] = float32(left), float32(right)
	}
}
