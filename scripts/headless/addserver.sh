# Add library for a server: the address is checked before the sign-in fields show. A reachable (Open)Subsonic server
# leads to the sign-in step, an address nothing listens on shows the error with Continue anyway and Try again, and
# editing the address after a passed check goes back to the address step. Needs SERVER=1.
failed=0
fact() { # fact NAME ACTUAL WANTED
    if [ "$2" = "$3" ]; then
        echo "ok   $1: $2" >>"$W/out/facts.txt"
        return
    fi
    failed=1
    echo "FAIL $1: got '$2', wanted '$3'" | tee -a "$W/out/facts.txt"
}

port=$(cat "$W/server/port")
ui settings libraries
settle 2
fact "Add library found" "$([ "$(ask press "Add library" 0)" -ge 1 ] && echo 1)" 1
settle 1
# the kind group's buttons aren't reachable by label: click the second one
click 1222 644
settle 1
shot addserver-step1
fact "step 1 shows the address" "$(ask shown "Server address")" 1
fact "step 1 has no user name" "$(ask shown "User name")" 0
fact "step 1 has Continue" "$(ask shown "Continue")" 1

wtype "http://127.0.0.1:$port"
settle 0.5 150
wtype -k Return
settle 2
shot addserver-step2
fact "step 2 shows the user name" "$(ask shown "User name")" 1
fact "step 2 shows Test connection" "$(ask shown "Test connection")" 1

# editing the address goes back to step 1
click 1280 662
settle 0.7 150
wtype -k End
wtype 1
settle 1.5
shot addserver-back
fact "an address edit goes back to step 1" "$(ask shown "User name")" 0

# an address nothing listens on
wtype -M ctrl -k a -m ctrl
wtype "http://127.0.0.1:1"
settle 0.5 150
wtype -k Return
settle 3
shot addserver-error
fact "error shows Continue anyway" "$(ask shown "Continue anyway")" 1
fact "error shows Try again" "$(ask shown "Try again")" 1
fact "error has no user name" "$(ask shown "User name")" 0
fact "Continue anyway found" "$([ "$(ask press "Continue anyway" 0)" -ge 1 ] && echo 1)" 1
settle 1
shot addserver-anyway
fact "Continue anyway shows the user name" "$(ask shown "User name")" 1

# a bare address (no scheme) is checked on both schemes, and the field then shows the address that answered
click 1280 662
settle 0.7 150
wtype -M ctrl -k a -m ctrl
wtype "127.0.0.1:$port"
settle 0.5 150
wtype -k Return
settle 3
shot addserver-bare
fact "a bare address reaches the sign-in step" "$(ask shown "User name")" 1
fact "the address field shows the scheme" "$(ask shown "http://127.0.0.1:$port")" 1

# the same server and user again is refused and the dialog stays
wtype headless
settle 0.5 150
wtype -k Return
refusal() { [ "$(ask shown "$1")" -ge 1 ] && echo 1; }
for _ in $(seq 1 30); do
    [ "$(refusal "Already added as Server")" = 1 ] && break
    sleep 0.5
done
settle 1
shot addserver-duplicate
fact "the same account is named" "$(refusal "Already added as Server")" 1
fact "the dialog stays open after the refusal" "$(ask shown "User name")" 1

# an address the daemon calls malformed offers no Continue anyway
click 1280 662
settle 0.7 150
wtype -M ctrl -k a -m ctrl
wtype "http://u:p@127.0.0.1:$port"
settle 0.5 150
wtype -k Return
settle 3
shot addserver-credentials
fact "an address with credentials offers no Continue anyway" "$(ask shown "Continue anyway")" 0
fact "its error is shown" "$(ask shown "Enter the user name and password in their own fields, not in the server address")" 1

[ "$failed" = 0 ]
