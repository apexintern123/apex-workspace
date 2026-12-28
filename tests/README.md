Security rule tests (Phase 6) run here with the Firebase emulator.

## Server flow tests (tests/flows.test.ts)

Check the approval, advance, missed clock-out, payroll-close, holiday and error-log logic against a local Firestore emulator. No production data is touched.

    npm run test:flows

Needs Java 11+. On some Windows machines the emulator fails to start ("failed to create a child event loop"); fix with a short temp folder:

    mkdir C:\tmpjava
    $env:JAVA_TOOL_OPTIONS="-Djava.io.tmpdir=C:/tmpjava -Djdk.net.unixdomain.tmpdir=C:/tmpjava"

A normal `npm test` skips this file.
