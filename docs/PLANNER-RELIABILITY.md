# Planner reliability changes

The Android background executor allows one retry after a planner request fails and uses a 95-second read timeout. The server model request timeout is configurable with MODEL_REQUEST_TIMEOUT_MS (30–90 seconds; default 80 seconds).

Server logs emit request lifecycle events with a request ID, provider/model identifiers, elapsed time, timeout state, and error category. Prompt contents, authorization headers, and user secrets are not logged.

A successful GitHub commit does not prove a successful Render deployment. Verify the Render deploy commit and /api/health before treating the server change as active. Android source changes require a newly built and safely signed APK before they reach installed devices.
