package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"math"
	"os"
	"strings"
	"sync"
	"time"

	amcore "github.com/SyngUp/amcore-hiro-go"
	"github.com/SyngUp/amcore-hiro-go/amsdk"
	"github.com/SyngUp/amcore-hiro-go/playback"
	"github.com/SyngUp/amcore-hiro-go/player"
	"github.com/SyngUp/amcore-hiro-go/player/audio"
)

// eventSink serializes JSON-lines events written to Vellune.
type eventSink struct {
	mu  sync.Mutex
	enc *json.Encoder
}

func (s *eventSink) write(event string, fields map[string]any) {
	if fields == nil {
		fields = map[string]any{}
	}
	fields["event"] = event
	s.mu.Lock()
	defer s.mu.Unlock()
	_ = s.enc.Encode(fields)
}

type playerCommand struct {
	Cmd     string          `json:"cmd"`
	Serial  string          `json:"serial"`
	Song    string          `json:"song"`
	Seconds float64         `json:"seconds"`
	Volume  *float64        `json:"volume"`
	DSP     json.RawMessage `json:"dsp"`
}

func readPlayerCommands(ctx context.Context) <-chan playerCommand {
	out := make(chan playerCommand, 8)
	go func() {
		defer close(out)
		scanner := bufio.NewScanner(os.Stdin)
		scanner.Buffer(make([]byte, 64*1024), 256*1024)
		for scanner.Scan() {
			var cmd playerCommand
			if err := json.Unmarshal(scanner.Bytes(), &cmd); err != nil {
				continue
			}
			select {
			case out <- cmd:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func commandContext(ctx context.Context, commands <-chan playerCommand, handle func(playerCommand) bool) error {
	for {
		select {
		case <-ctx.Done():
			return nil
		case cmd, ok := <-commands:
			if !ok {
				return nil
			}
			if !handle(cmd) {
				return nil
			}
		}
	}
}

func playerErrorText(err error) string {
	if err == nil {
		return ""
	}
	switch {
	case errors.Is(err, amcore.ErrNoAccount), errors.Is(err, amcore.ErrAccountNotFound):
		return "No matching Apple ID sign-in; sign in again"
	case errors.Is(err, player.ErrBitPerfect):
		return "Bit-perfect output needs stereo lossless ALAC, unity volume and a named exclusive output"
	case errors.Is(err, audio.ErrDevice):
		return "The selected audio output is unavailable"
	case errors.Is(err, amsdk.ErrClosed), errors.Is(err, amsdk.ErrStaleAccount):
		return "The native Apple session ended; sign in again"
	case errors.Is(err, playback.ErrQualityUnavailable):
		return "The requested audio quality is unavailable for this track"
	case errors.Is(err, context.DeadlineExceeded):
		return "Playback preparation timed out"
	case errors.Is(err, context.Canceled):
		return "Playback was cancelled"
	case errors.Is(err, player.ErrLiveStream):
		return "Live streams cannot be seeked"
	}
	if strings.Contains(strings.ToLower(err.Error()), "nothing loaded") {
		return "Waiting for track to finish loading"
	}
	if d := playback.Diagnose(err); d.Code != "" && d.Code != "internal" {
		if d.Status != 0 {
			return fmt.Sprintf("%s (HTTP %d)", d.Code, d.Status)
		}
		return d.Code
	}
	return "Native playback failed"
}

func cmdDevices(args []string) error {
	if len(args) != 0 {
		return errors.New("usage: vellune-helper devices")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	devices, err := player.OutputDevices(ctx)
	if err != nil {
		return errors.New("audio output unavailable")
	}
	return json.NewEncoder(os.Stdout).Encode(devices)
}

func configureNativeOutput(ctx context.Context, engine *player.Engine, device string, bitPerfect bool) error {
	if device == "" && !bitPerfect {
		return nil
	}
	if bitPerfect && device == "" {
		return player.ErrBitPerfect
	}
	setCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	return engine.SetOutput(setCtx, player.OutputOptions{DeviceID: device, BitPerfect: bitPerfect})
}

type protocolPlayState struct {
	mu          sync.Mutex
	serial      string
	started     time.Time
	lastErr     string
	lastInfo    string
	lastEnd     string
	pendingSeek *time.Duration
}

func (s *protocolPlayState) set(serial string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial != serial {
		s.serial, s.started = serial, time.Now()
		s.lastErr, s.lastInfo, s.lastEnd = "", "", ""
		s.pendingSeek = nil
	}
}

func (s *protocolPlayState) setPendingSeek(serial string, pos time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial == serial {
		d := pos
		s.pendingSeek = &d
	}
}

func (s *protocolPlayState) takePendingSeek(serial string) (time.Duration, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial != serial || s.pendingSeek == nil {
		return 0, false
	}
	d := *s.pendingSeek
	s.pendingSeek = nil
	return d, true
}

func (s *protocolPlayState) get() (string, time.Time) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.serial, s.started
}

func (s *protocolPlayState) isCurrent(serial string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.serial == serial
}

func (s *protocolPlayState) claimError(serial, text string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial != serial || s.lastErr == text {
		return false
	}
	s.lastErr = text
	return true
}

func (s *protocolPlayState) claimInfo(serial, info string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial != serial || s.lastInfo == info {
		return false
	}
	s.lastInfo = info
	return true
}

func (s *protocolPlayState) claimEnd(serial string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.serial != serial || s.lastEnd == serial {
		return false
	}
	s.lastEnd = serial
	return true
}

func emitNativeState(sink *eventSink, serial string, playing, loading bool, position, duration time.Duration, ended, starved bool) {
	sink.write("state", map[string]any{
		"serial":   serial,
		"playing":  playing,
		"loading":  loading,
		"position": position.Seconds(),
		"duration": duration.Seconds(),
		"ended":    ended,
		"starved":  starved,
	})
}

func emitNativeInfo(sink *eventSink, serial string, path player.SignalPath, state *protocolPlayState) {
	payload, err := json.Marshal(path)
	if err != nil {
		return
	}
	if !state.claimInfo(serial, string(payload)) {
		return
	}
	sink.write("info", map[string]any{"serial": serial, "path": path})
}

// cmdPlayer keeps one authenticated player alive for Vellune's queue. Vellune
// sends one JSON command per line on stdin and receives JSON events on stdout.
func cmdPlayer(ctx context.Context, args []string) error {
	fs := flag.NewFlagSet("play", flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	stateDir := fs.String("state", defaultStateDir(), "state directory")
	account := fs.String("account", "", "account selector")
	quality := fs.String("quality", "lossless", "preferred audio quality")
	device := fs.String("device", "", "audio output device")
	bitPerfect := fs.Bool("bitperfect", false, "exclusive bit-perfect output")
	if err := fs.Parse(args); err != nil || fs.NArg() != 0 {
		return errors.New("usage: vellune-helper play --state <dir> [--quality high|lossless|hires] [--device <id>] [--bitperfect]")
	}
	if !containsString(playback.Qualities, *quality) {
		return errors.New("unsupported audio quality")
	}
	client, err := amsdk.Open(amsdk.Config{StateDir: *stateDir, Account: *account})
	if err != nil {
		return errors.New(playerErrorText(err))
	}
	defer client.Close()
	session, err := client.Session(ctx)
	if err != nil {
		return errors.New(playerErrorText(err))
	}
	p, err := player.New(session, player.WithQuality(*quality, playback.QualityPolicy{}), player.WithoutPrefetch())
	if err != nil {
		return errors.New(playerErrorText(err))
	}
	defer p.Close()
	engine := p.Engine()
	engine.SetVolume(1)
	if err := configureNativeOutput(ctx, engine, *device, *bitPerfect); err != nil {
		return errors.New(playerErrorText(err))
	}
	if !*bitPerfect {
		if err := applyVelluneDSP(engine, []byte(os.Getenv("VELLUNE_DSP"))); err != nil {
			return err
		}
	}

	sink := &eventSink{enc: json.NewEncoder(os.Stdout)}
	sink.write("ready", map[string]any{"quality": *quality, "device": *device, "bitPerfect": *bitPerfect})
	state := &protocolPlayState{}
	done := make(chan struct{})
	defer close(done)
	go func() {
		ticker := time.NewTicker(250 * time.Millisecond)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-done:
				return
			case <-ticker.C:
			}
			serial, _ := state.get()
			if serial == "" {
				continue
			}
			st := p.State()
			emitNativeState(sink, serial, st.Playing, st.Loading, st.Position, st.Duration, st.Ended, st.Starved)
			if st.Ended && state.claimEnd(serial) {
				sink.write("ended", map[string]any{"serial": serial})
			}
			emitNativeInfo(sink, serial, engine.SignalPath(), state)
			if st.Err != nil && state.claimError(serial, st.Err.Error()) {
				sink.write("error", map[string]any{"serial": serial, "message": playerErrorText(st.Err)})
			}
			if st.OutputError != "" && state.claimError(serial, st.OutputError) {
				sink.write("error", map[string]any{"serial": serial, "message": "The audio output reported an error"})
			}
		}
	}()

	return commandContext(ctx, readPlayerCommands(ctx), func(cmd playerCommand) bool {
		switch strings.ToLower(strings.TrimSpace(cmd.Cmd)) {
		case "play":
			if strings.TrimSpace(cmd.Song) == "" || cmd.Serial == "" {
				return true
			}
			state.set(cmd.Serial)
			if cmd.Volume != nil && !*bitPerfect {
				engine.SetVolume(clampedVolume(*cmd.Volume))
			}
			serial, song := cmd.Serial, strings.TrimSpace(cmd.Song)
			startAt := time.Duration(0)
			if cmd.Seconds > 0 {
				startAt = time.Duration(cmd.Seconds * float64(time.Second))
			}
			emitNativeState(sink, serial, false, true, startAt, 0, false, false)
			go func() {
				startCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
				defer cancel()
				var err error
				if startAt > 0 {
					err = p.PlayAt(startCtx, startAt, amsdk.SongFromID(song))
				} else {
					err = p.Play(startCtx, amsdk.SongFromID(song))
				}
				if err != nil {
					if state.isCurrent(serial) && !errors.Is(err, context.Canceled) {
						sink.write("error", map[string]any{"serial": serial, "message": playerErrorText(err)})
					}
					return
				}
				if !state.isCurrent(serial) {
					return
				}
				if queuedPos, ok := state.takePendingSeek(serial); ok {
					_ = p.Seek(queuedPos)
				}
				st := p.State()
				emitNativeState(sink, serial, st.Playing, st.Loading, st.Position, st.Duration, st.Ended, st.Starved)
			}()
		case "pause":
			serial, _ := state.get()
			if err := p.Pause(); err != nil {
				if serial != "" && !strings.Contains(strings.ToLower(err.Error()), "nothing loaded") {
					sink.write("warn", map[string]any{"serial": serial, "message": playerErrorText(err)})
				}
			} else if serial != "" {
				st := p.State()
				emitNativeState(sink, serial, st.Playing, st.Loading, st.Position, st.Duration, st.Ended, st.Starved)
			}
		case "resume":
			serial, _ := state.get()
			if err := p.Resume(); err != nil {
				if serial != "" && !strings.Contains(strings.ToLower(err.Error()), "nothing loaded") {
					sink.write("warn", map[string]any{"serial": serial, "message": playerErrorText(err)})
				}
			} else if serial != "" {
				st := p.State()
				emitNativeState(sink, serial, st.Playing, st.Loading, st.Position, st.Duration, st.Ended, st.Starved)
			}
		case "seek":
			if cmd.Seconds < 0 {
				cmd.Seconds = 0
			}
			serial, _ := state.get()
			target := time.Duration(cmd.Seconds * float64(time.Second))
			curState := p.State()
			if curState.Loading {
				state.setPendingSeek(serial, target)
				if serial != "" {
					emitNativeState(sink, serial, curState.Playing, true, target, curState.Duration, false, false)
				}
				return true
			}
			if err := p.Seek(target); err != nil {
				if strings.Contains(strings.ToLower(err.Error()), "nothing loaded") {
					state.setPendingSeek(serial, target)
				} else if serial != "" && !errors.Is(err, context.Canceled) {
					sink.write("warn", map[string]any{"serial": serial, "message": playerErrorText(err)})
				}
			} else if serial != "" {
				st := p.State()
				emitNativeState(sink, serial, st.Playing, st.Loading, st.Position, st.Duration, st.Ended, st.Starved)
			}
		case "volume":
			if cmd.Volume == nil {
				return true
			}
			if *bitPerfect {
				serial, _ := state.get()
				sink.write("warn", map[string]any{"serial": serial, "message": "Bit-perfect output keeps digital volume at 100%; use the device volume"})
				return true
			}
			engine.SetVolume(clampedVolume(*cmd.Volume))
		case "dsp":
			if err := applyVelluneDSP(engine, cmd.DSP); err != nil {
				serial, _ := state.get()
				sink.write("warn", map[string]any{"serial": serial, "message": "Sound processing settings could not be applied"})
			}
		case "stop":
			p.Stop()
			serial, _ := state.get()
			if serial != "" {
				emitNativeState(sink, serial, false, false, 0, 0, false, false)
			}
			state.set("")
		case "quit", "exit":
			return false
		}
		return true
	})
}

// cmdPlayFile plays a local lossless download through the same native decoder
// and output path as Apple playback. It needs no account.
func cmdPlayFile(ctx context.Context, args []string) error {
	fs := flag.NewFlagSet("playfile", flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	file := fs.String("file", "", "local audio file")
	volume := fs.Float64("volume", 1, "volume")
	start := fs.Float64("start", 0, "start position in seconds")
	device := fs.String("device", "", "audio output device")
	bitPerfect := fs.Bool("bitperfect", false, "exclusive bit-perfect output")
	if err := fs.Parse(args); err != nil || fs.NArg() != 0 || *file == "" || math.IsNaN(*volume) || *volume < 0 || *volume > 1 {
		return errors.New("usage: vellune-helper playfile --file <path> [--volume 0..1] [--start <sec>] [--device <id>] [--bitperfect]")
	}
	if *bitPerfect && *volume != 1 {
		return player.ErrBitPerfect
	}
	failures := make(chan error, 1)
	engine := player.NewEngine(player.Events{Error: func(event player.ErrorEvent) {
		select {
		case failures <- event.Err:
		default:
		}
	}})
	defer engine.Close()
	engine.SetVolume(*volume)
	startCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
	h, err := engine.OpenFile(startCtx, player.FileRequest{Path: *file, TrackID: "download"})
	cancel()
	if err != nil {
		return errors.New(playerErrorText(err))
	}
	defer h.Close()
	if err := configureNativeOutput(ctx, engine, *device, *bitPerfect); err != nil {
		return errors.New(playerErrorText(err))
	}
	if !*bitPerfect {
		if err := applyVelluneDSP(engine, []byte(os.Getenv("VELLUNE_DSP"))); err != nil {
			return err
		}
	}
	actReq := player.ActivationRequest{}
	if *start > 0 {
		actReq.Position = time.Duration(*start * float64(time.Second))
	}
	if _, err := engine.Activate(h, actReq); err != nil {
		return errors.New(playerErrorText(err))
	}

	sink := &eventSink{enc: json.NewEncoder(os.Stdout)}
	sink.write("ready", map[string]any{"bitPerfect": *bitPerfect, "device": *device})
	var infoMu sync.Mutex
	lastInfo := ""
	lastError := ""
	ended := false
	done := make(chan struct{})
	defer close(done)
	go func() {
		ticker := time.NewTicker(250 * time.Millisecond)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-done:
				return
			case <-ticker.C:
			}
			st := engine.State()
			emitNativeState(sink, "local", st.Playing, false, st.Position, st.Duration, st.Ended, st.Starved)
			if st.Ended && !ended {
				ended = true
				sink.write("ended", map[string]any{"serial": "local"})
			}
			infoMu.Lock()
			path := engine.SignalPath()
			payload, _ := json.Marshal(path)
			key := string(payload)
			if key != lastInfo && key != "" {
				lastInfo = key
				sink.write("info", map[string]any{"serial": "local", "path": path})
			}
			infoMu.Unlock()
			select {
			case err := <-failures:
				if err != nil && err.Error() != lastError {
					lastError = err.Error()
					sink.write("error", map[string]any{"serial": "local", "message": playerErrorText(err)})
				}
			default:
			}
			if st.OutputError != "" && st.OutputError != lastError {
				lastError = st.OutputError
				sink.write("error", map[string]any{"serial": "local", "message": "The audio output reported an error"})
			}
		}
	}()

	return commandContext(ctx, readPlayerCommands(ctx), func(cmd playerCommand) bool {
		switch strings.ToLower(strings.TrimSpace(cmd.Cmd)) {
		case "pause":
			infoMu.Lock()
			engine.Pause()
			st := engine.State()
			emitNativeState(sink, "local", st.Playing, false, st.Position, st.Duration, st.Ended, st.Starved)
			infoMu.Unlock()
		case "resume":
			infoMu.Lock()
			if _, err := engine.Resume(); err != nil {
				if !strings.Contains(strings.ToLower(err.Error()), "nothing loaded") {
					sink.write("warn", map[string]any{"serial": "local", "message": playerErrorText(err)})
				}
			} else {
				st := engine.State()
				emitNativeState(sink, "local", st.Playing, false, st.Position, st.Duration, st.Ended, st.Starved)
			}
			infoMu.Unlock()
		case "seek":
			if cmd.Seconds < 0 {
				cmd.Seconds = 0
			}
			infoMu.Lock()
			if _, err := engine.Seek(time.Duration(cmd.Seconds * float64(time.Second))); err != nil {
				if !strings.Contains(strings.ToLower(err.Error()), "nothing loaded") && !errors.Is(err, context.Canceled) {
					sink.write("warn", map[string]any{"serial": "local", "message": playerErrorText(err)})
				}
			} else {
				st := engine.State()
				emitNativeState(sink, "local", st.Playing, false, st.Position, st.Duration, st.Ended, st.Starved)
			}
			infoMu.Unlock()
		case "volume":
			if cmd.Volume == nil {
				return true
			}
			if *bitPerfect {
				sink.write("warn", map[string]any{"serial": "local", "message": "Bit-perfect output keeps digital volume at 100%; use the device volume"})
				return true
			}
			engine.SetVolume(clampedVolume(*cmd.Volume))
		case "dsp":
			if err := applyVelluneDSP(engine, cmd.DSP); err != nil {
				sink.write("warn", map[string]any{"serial": "local", "message": "Sound processing settings could not be applied"})
			}
		case "stop":
			infoMu.Lock()
			engine.Stop()
			sink.write("state", map[string]any{
				"serial": "local", "playing": false, "loading": false,
				"position": 0.0, "duration": 0.0, "ended": false, "starved": false,
			})
			infoMu.Unlock()
			return false
		case "quit", "exit":
			return false
		}
		return true
	})
}

func clampedVolume(value float64) float64 {
	if value < 0 {
		return 0
	}
	if value > 1 {
		return 1
	}
	return value
}

func containsString(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}
