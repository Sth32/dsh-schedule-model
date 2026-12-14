## Compatibility

`engines.dsh` is now `>=0.2.2-rc.1`, without an upper bound. Newer DSH versions can install the plugin; only tested versions are verified. The scheduler, session routing and existing task configuration are unchanged.

## Validation

60 unit tests passed and one was skipped. Verified native and market version boundaries, stock rc.2 install and update, and an older Web host smoke test with a mock provider. Runtime package files match v0.1.15.

中文：只设 DSH 最低版本，不因未来版本号拒装；后续版本单独回归验证。
