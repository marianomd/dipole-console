# Contributing to Dipole Console

Report bugs and ideas in [Dipole Console issues](https://github.com/marianomd/dipole-console/issues), including
Console and firmware version/build, operating system, connection and reproduction steps. This derivative is
maintained separately; upstream acceptance is not a requirement for Dipole changes.

Keep changes focused and run the relevant core, unit and browser checks. Protocol/storage changes must define
formats and supported migrations, preserve unrelated settings/calibration and verify backup and write readback.
Keep firmware/core dependencies pinned to the reviewed revision recorded in `firmware-revision`.

Retain the original licence, required notices and third-party attribution. Do not commit private signing keys,
radio backups, real PINs or radio-specific personal data. Synthetic test fixtures must remain distinguishable
from device dumps. Upstream contributions are optional and follow that project's own process.
