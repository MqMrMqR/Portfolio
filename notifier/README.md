# MqR Inbox for Windows

A per-user notification companion for incoming domain mail. It checks every 20 seconds while online and backs off to three minutes on errors. An inbound event is recorded only for deliveries after the database migration. The client saves a sequence number after Windows accepts a notification, and resumes from there on restart. It never accesses Gmail.

## Build and pair

Use Windows with the Rust MSVC toolchain. Deploy the mail notification migration and device-sessions function first. Build in this directory with `cargo build --release --locked`. Copy the executable to a stable location in the Windows user's local application data folder. Run the following modes on that copy, waiting for each to finish.

- `--register` creates the MqR Inbox Start menu shortcut with a dedicated app ID.
- `--pair` creates or reuses a random key in Windows Credential Manager. Set the project secret `MQR_NOTIFY_HASH` to the contents of `%LOCALAPPDATA%\MqR Inbox\pair.sha256` and remove the file. Only one key is active at once. Unset the project secret to revoke it.
- `--check` tests the endpoint without retrieving any messages and writes the result to check.txt in the same directory. Windows may report an unknown app until the first notification.
- `--background` starts the single-instance listener without opening a browser. No arguments opens the Inbox and starts the listener if needed. End mqr-notify.exe in Task Manager to stop.

Notifications show sender and subject even when the website is locked. Adjust Windows lock screen privacy accordingly. Clicking opens a fixed HTTPS URL with the message ID in its fragment. Web authentication is still required for all message content.

Run `cargo test --release --locked` for XML and resume checks. To also verify silent notification delivery after registration, append `-- --include-ignored`.
