# Live test with two phones
Free. It needs one Windows computer and two Android phones on the same Wi-Fi.

1. Download this repository (Code > Download ZIP) and unpack it. Open `services/api` and double-click `start-test-server.bat`.
2. The first time, choose one password (10 or more letters). The window then shows the computer's IPv4 address.
3. Install the APK on both phones. On the sign-in screen tap **Server** and enter that address with `:8000`, for example `192.168.0.105:8000`.
4. Phone 1: sign in as `driver@example.edu`, tap **Start trip**, allow location. On Android 17 also allow Nearby devices, which the phone needs to reach a computer on the same Wi-Fi. Phone 2: sign in as `student@example.edu` and choose the same bus.
5. Walk or drive with phone 1. Phone 2 should show the bus moving with a green LIVE label a few seconds old. The bus counts as on route only within 300 m of Route 03, so elsewhere the label says the position is not reliable.
6. Test trips start 30 and 45 minutes after setup. Later, sign in as `admin@example.edu` and add trips under **Plan**. The admin can also add drivers and approve students.

**Away from the Wi-Fi** the phone keeps its points and sends them when the server is reachable again. For tracking on a real road the server needs a public https address. A free Cloudflare quick tunnel (`cloudflared tunnel --url http://localhost:8000`) gives a temporary one without an account, for testing only. Anyone who learns the address can reach the sign-in page, so use a strong password and close it afterwards. A permanent server is a separate decision.
