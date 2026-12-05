# Contributing to SadLab

Thank you for helping build **SadLab**! Anyone can contribute new Linux/DevOps troubleshooting scenarios, UI improvements, or orchestrator features via a Pull Request.

---

## How the Contribution Flow Works
1. **Fork** this repository (`https://github.com/manavahir902/sadlab`) and create a new branch.
2. Add your scenario or feature and test it locally with Docker.
3. Open a **Pull Request (PR)** targeting `main`.
4. GitHub Actions automatically validates Terraform, builds all scenario images, verifies `check.sh` fails on the broken state, and scans with **Trivy**.
5. Once the maintainer reviews and **merges your PR into `main`**, the update is deployed to **https://sadlab.manavahir.me**.

---

## Adding a New Troubleshooting Scenario

### 1. Create a Scenario Folder
Create a new directory under `scenarios/`, for example `scenarios/05-your-scenario-name/`, containing 3 files:

- **`Dockerfile`**:
  - Base on `debian:bookworm-slim`
  - Install `ttyd` (`1.7.7`) to `/usr/local/bin/ttyd` and `docker-systemctl-replacement` (`systemctl3.py`) to `/usr/local/bin/systemctl`
  - Set up the broken service/config state (keep image size small and avoid filling host disk)
  - Copy `entrypoint.sh` and `check.sh` (`/usr/local/bin/check.sh`)
- **`entrypoint.sh`**:
  - Start any background processes / attempt to start the broken service
  - Write a clear `/etc/motd` explaining the goal
  - End with `exec ttyd -W -p 7681 bash --login`
- **`check.sh`**:
  - Print a clear `SOLVED: ...` message and `exit 0` when fixed
  - Print a clear `NOT SOLVED: ...` message and `exit 1` when still broken

### 2. Register Your Scenario in `orchestrator/server.js`
Add an entry to the `SCENARIOS` object in `orchestrator/server.js`:
```js
'05-your-scenario-name': {
  id: '05-your-scenario-name',
  title: '05. Your Scenario Title',
  difficulty: 'Easy', // Easy | Medium | Hard
  tags: ['Linux', 'Systemd'],
  image: 'sadserver-scenario-05',
  description: 'Clear one-sentence problem statement.',
  hints: [
    'First helpful hint with `command`',
    'Second hint pointing to the fix'
  ]
}
```

### 3. Test Locally Before Opening a PR
```bash
# Build your scenario image
docker build -t sadserver-scenario-05 ./scenarios/05-your-scenario-name

# 1. Verify check.sh FAILS on the initial broken state (must exit 1)
CID=$(docker run -d --rm sadserver-scenario-05)
sleep 2
docker exec $CID /usr/local/bin/check.sh   # Should print NOT SOLVED and exit 1

# 2. Shell in, fix the issue, and verify check.sh PASSES (must exit 0)
docker exec -it $CID bash
docker rm -f $CID
```

### Security Rules for Scenarios
- Scenarios must work **without `--privileged`** and **without internet access** (`--internal` Docker network).
- Do not include large binary blobs or scripts that consume excessive disk/RAM (containers are capped at `256m` RAM and `0.5` CPU).
