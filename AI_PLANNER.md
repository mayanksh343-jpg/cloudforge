# CloudForge AI planner (first release)

Run the existing FastAPI and Vite applications as usual. Install Ollama on the same host as the backend, then run:

```powershell
ollama pull qwen3:8b
ollama list
```

Start Ollama if not already running. The backend uses the local API at 127.0.0.1:11434. Set CLOUDFORGE_OLLAMA_MODEL in the backend environment to select a different installed local model.

Log in and open Create Infrastructure. Enter a natural-language request, generate a suggestion, inspect it, and click Use these settings. The existing Generate Terraform, Plan, Approve and Apply sequence is unchanged. No AWS action is performed by the AI endpoint. The current template supports one EC2 instance in a public subnet only. It does not support RDS, S3, multiple instances, private networking, HTTPS, application installation or cost guarantees.

The model may misunderstand requests; inspect all settings and Terraform plans. The instance receives a public IP even if HTTP is disabled. AWS charges may apply. Do not include secrets in prompts. This local-development endpoint is not hardened for public deployment.

Run the isolated planner tests from backend with your existing Python environment:
```powershell
python -m unittest discover -s tests -v
```
Run the frontend build from frontend:
```powershell
npm ci
npm run build
```

Repository hygiene: generated infrastructure and frontend.zip are now ignored, but existing tracked files and historical commits are NOT removed by .gitignore. Back up local Terraform state and plans before any cleanup; make the repository private, review/rotate exposed secrets, and untrack generated artifacts in a separate cleanup. Never delete live Terraform state casually.
