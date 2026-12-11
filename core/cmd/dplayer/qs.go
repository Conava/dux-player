package main

import (
	"fmt"
	"os"

	"github.com/duxlabs-dev/dux-go/qtbase"
	"github.com/ebitengine/purego"
)

// loadQtBase loads the library into this process, which catches one built
// against another Qt before the UI has started.
func loadQtBase() (string, error) {
	lib, err := qtbase.Locate(nil)
	if err != nil {
		return "", err
	}
	if _, err := purego.Dlopen(lib, purego.RTLD_NOW|purego.RTLD_GLOBAL); err != nil {
		return "", err
	}
	return lib, nil
}

// runUIIfAsked turns this process into the UI when started as `dplayer qs`.
// The window launcher starts every UI this way. It returns for any other command.
func runUIIfAsked() {
	if len(os.Args) < 2 || os.Args[1] != qtbase.Subcommand {
		// A crash handler relaunches the process without arguments.
		qtbase.MaybeRunAndExit(nil)
		return
	}
	lib, err := loadQtBase()
	if err != nil {
		fmt.Fprintf(os.Stderr, "dplayer: the UI needs dux-qt-base (libdux-qt-base.so.0), which failed to load: %v; see Requirements in the README\n", err)
		os.Exit(127)
	}
	qtbase.MaybeRunAndExit(func() (string, error) { return lib, nil })
}
