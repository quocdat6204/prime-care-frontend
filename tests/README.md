# X-ray UI smoke test

Run npm run build first. Install/use Playwright with Chrome available, then run node tests/xray-ui.cjs. If Playwright is supplied outside this project, set PLAYWRIGHT_MODULE to its package directory.

The harness runs Vite on 127.0.0.1:5189, mocks only /xray/ API requests and closes Chrome/Vite afterward. No real patient data or backend writes are used. It verifies analysis before save, drawing and excluding annotations, saving once, editing a saved film, comparison, and read-only access to another doctor's film. A comparison screenshot is generated locally and ignored by Git.
