# 0014. Backup encryption: the user chooses

- Status: accepted
- Date: 2026-12-02

## Context

Backups go to the user's Google Drive. A key only the user holds is the strongest privacy story but loses the backup if the key is lost. Relying on the Drive app data folder alone makes restore effortless but leaves the data readable to anyone with access to the Google account.

## Decision

Offer both, chosen during backup setup:

- **Standard (default):** the backup is encrypted with a random key stored in the Drive app data folder alongside it. Restore needs only the Google sign-in. Protects against casual exposure (the file isn't readable if copied elsewhere), not against someone who controls the Google account.
- **Private (opt-in):** the key is derived from a user passphrase (Argon2id or scrypt via a vetted native library) and never leaves the phone; a printable recovery code is shown once. Without the passphrase or code the backup can't be restored, and the setup screen says so in plain words.

The user can switch modes later; switching re-encrypts the next backup. The backup file format records which mode and KDF parameters were used.

## Consequences

Two paths to build and test in M4, and the restore flow must handle both. Copy must be honest about what each protects against: the Backup design's line "Encrypted with a key only you hold. We can't read it" is true only in Private mode.
