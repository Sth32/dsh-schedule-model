## Compatibility

- Admit DSH 0.3.x from 0.3.0-rc.1 up to, but not including, 0.4.0 prereleases. Keep the previous 0.2.x range and 0.3.0-alpha.1.
- Host admission is not verification of future 0.3.x releases. No schedule, routing, or configuration behavior changed.

## Validation

- 60 unit tests passed, one skipped. Native install and isolated Chromium Web verified on 0.3.0-rc.1 and rc.2, with Web regression on 0.2.2-rc.5. Native schedules retained rules, IDs, working directories and model overrides through update. Mock delivery and GUI model change, query and clear passed.

中文：放宽 DSH 0.3.x 安装范围，不改变原有定时任务行为。未来 0.3.x 持续回归，不代表已提前实测。
