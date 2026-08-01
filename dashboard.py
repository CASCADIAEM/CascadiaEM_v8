import streamlit as st
import subprocess
import os
import socket
import datetime

# Directories & Branding Configuration
base_dir = os.path.expanduser("~/developer")
active_dir = os.path.join(base_dir, "CascadiaEM_v8_Active")
history_dir = os.path.join(base_dir, "HISTORICAL_BUILDS")
token_meta_file = os.path.join(active_dir, ".token_meta")
logo_path = os.path.join(active_dir, "v8_frontend", "public", "assets", "logo", "cem_logo.png")

has_logo = os.path.exists(logo_path)

# Page Setup with Brand Assets
st.set_page_config(
    page_title="CascadiaEM Master Dev Suite",
    layout="wide",
    page_icon=logo_path if has_logo else "🛡️"
)

# ==========================================
# 🎨 HIGH-VISIBILITY CSS CUSTOM STYLING
# ==========================================
st.markdown("""
<style>
/* Enforce Arial typography universally */
html, body, [class*="css"], [class*="st-"] {
    font-family: Arial, Helvetica, sans-serif !important;
}

/* Make Streamlit Tabs HUGE and tactile */
button[data-baseweb="tab"] {
    padding: 16px 28px !important;
    background-color: #1e293b !important;
    border: 2px solid #475569 !important;
    border-radius: 8px 8px 0px 0px !important;
    margin-right: 8px !important;
    transition: all 0.2s ease-in-out !important;
}

/* Hover state for tabs */
button[data-baseweb="tab"]:hover {
    background-color: #2563eb !important;
    border-color: #60a5fa !important;
}

/* Selected active tab styling */
button[data-baseweb="tab"][aria-selected="true"] {
    background-color: #1d4ed8 !important;
    border-color: #93c5fd !important;
    box-shadow: 0px 4px 12px rgba(37, 99, 235, 0.4) !important;
}

/* Tab Text Styling */
button[data-baseweb="tab"] p {
    font-size: 22px !important;
    font-weight: 800 !important;
    color: #ffffff !important;
    letter-spacing: 0.5px !important;
}

/* Make all action buttons large and bold */
div.stButton > button {
    font-size: 18px !important;
    font-weight: 800 !important;
    padding: 14px 24px !important;
    border-radius: 8px !important;
    border: 2px solid #3b82f6 !important;
    transition: all 0.2s ease-in-out !important;
}

div.stButton > button:hover {
    transform: translateY(-2px);
    box-shadow: 0px 6px 16px rgba(59, 130, 246, 0.3) !important;
}
</style>
""", unsafe_allow_html=True)

# Initialize Session State
if "target_dir" not in st.session_state:
    st.session_state.target_dir = active_dir
if "target_name" not in st.session_state:
    st.session_state.target_name = "Active Workspace (Main Build)"

# Initialize Token Creation Date File
if not os.path.exists(token_meta_file):
    try:
        with open(token_meta_file, "w") as f:
            f.write("2026-07-17")
    except:
        pass

def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

def get_git_metrics(target_path):
    try:
        count = subprocess.run(["git", "rev-list", "--count", "HEAD"], cwd=target_path, capture_output=True, text=True).stdout.strip()
        last_log = subprocess.run(["git", "log", "-1", "--format=%cd", "--date=relative"], cwd=target_path, capture_output=True, text=True).stdout.strip()
        return count if count else "0", last_log if last_log else "Never"
    except:
        return "0", "Disconnected"

def get_token_days_left():
    try:
        with open(token_meta_file, "r") as f:
            created_date_str = f.read().strip()
        created_date = datetime.datetime.strptime(created_date_str, "%Y-%m-%d").date()
        today = datetime.date(2026, 7, 17)
        elapsed = (today - created_date).days
        remaining = 90 - elapsed
        return max(0, remaining)
    except:
        return 90

def get_project_files(target_dir):
    valid_exts = ('.py', '.ts', '.tsx', '.css', '.json', '.html')
    file_list = []
    for root, dirs, files in os.walk(target_dir):
        if "node_modules" in root or ".git" in root or ".vite" in root or "__pycache__" in root:
            continue
        for f in files:
            if f.endswith(valid_exts):
                rel_path = os.path.relpath(os.path.join(root, f), target_dir)
                file_list.append(rel_path)
    file_list.sort()
    return file_list

# ==========================================
# 📖 SIDEBAR OPERATIONAL PLAYBOOK
# ==========================================
with st.sidebar:
    if has_logo:
        st.image(logo_path, use_container_width=True)
    st.header("📖 Operating Manual")
    
    with st.expander("🔒 System Safeguards & Cheat Sheet", expanded=True):
        st.markdown("""
        **Port Assignment Reference:**
        * **Frontend Interface:** `8080`
        * **Python Backend Engine:** `5001`
        * **Firebase Auth Emulator:** `9099`
        * **Firestore Emulator:** `8080`
        
        **Mandatory Rules:**
        1. **Fonts:** `Arial` typography stack across all CSS.
        2. **Ports:** Do NOT alter server preview ports.
        3. **Safety:** Always commit before accepting AI code edits.
        
        **Emergency Recovery Commands:**
        * Clear Port 8080: `lsof -t -i:8080 | xargs kill -9`
        * Launch Emulators: `npx firebase emulators:start`
        """)

# ==========================================
# 🔍 DISCOVERY ENGINE
# ==========================================
def find_backend_script(target_dir):
    standard_path = os.path.join(target_dir, "v8_backend")
    for script in ["server.py", "app.py", "main.py"]:
        p = os.path.join(standard_path, script)
        if os.path.exists(p) and os.path.getsize(p) > 0:
            return p
    return None

def find_frontend_dir(target_dir):
    if os.path.exists(os.path.join(target_dir, "firebase.json")):
        public_path = os.path.join(target_dir, "public")
        if os.path.exists(public_path): return public_path, "static"

    for root, dirs, files in os.walk(target_dir):
        if "node_modules" in root or "v8_backend" in root or "functions" in root: continue
        if "package.json" in files: return root, "react"
    return None, None

backend_script = find_backend_script(st.session_state.target_dir)
frontend_dir, frontend_type = find_frontend_dir(st.session_state.target_dir)

backend_live = is_port_open(5001)
frontend_live = is_port_open(8080)

# Header
if has_logo:
    title_col, logo_col = st.columns([4, 1])
    with title_col:
        st.title("CascadiaEM Master Control Suite")
        st.caption("Central Operations Control & Backup Management")
    with logo_col:
        st.image(logo_path, width=90)
else:
    st.title("🛡️ CascadiaEM Master Control Suite")
    st.caption("Central Operations Control & Backup Management")

if st.session_state.target_dir == active_dir:
    st.success(f"📍 **Active Environment:** {st.session_state.target_name}")
else:
    st.warning(f"⚠️ **Archived Reference Layer:** {st.session_state.target_name}")

# System Status Matrix
if backend_live and frontend_live:
    status_border_color = "#10b981"
    status_bg_color = "rgba(16, 185, 129, 0.04)"
    status_label_text = "ALL SYSTEMS ONLINE"
elif backend_live or frontend_live:
    status_border_color = "#f59e0b"
    status_bg_color = "rgba(245, 158, 11, 0.04)"
    status_label_text = "PARTIAL SYSTEM RUNNING"
else:
    status_border_color = "#ef4444"
    status_bg_color = "rgba(239, 68, 68, 0.04)"
    status_label_text = "SYSTEMS OFFLINE"

total_commits, last_sync = get_git_metrics(st.session_state.target_dir)
days_left = get_token_days_left()

st.markdown(f"""
<div style="border: 3px solid {status_border_color}; background-color: {status_bg_color}; padding: 18px; border-radius: 10px; margin-bottom: 24px;">
    <div style="font-size: 14px; font-weight: 900; color: {status_border_color}; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px;">
        ● System Matrix Status: {status_label_text}
    </div>
    <div style="display: flex; flex-wrap: wrap; gap: 16px;">
        <div style="flex: 1; min-width: 200px; background: #131B2F; padding: 12px; border-radius: 6px; border: 1px solid #1E293B;">
            <div style="font-size: 12px; color: #94a3b8; font-weight: 800;">BACKEND (PORT 5001)</div>
            <div style="font-size: 22px; font-weight: bold; color: {'#10b981' if backend_live else '#ef4444'};">{'ONLINE' if backend_live else 'OFFLINE'}</div>
        </div>
        <div style="flex: 1; min-width: 200px; background: #131B2F; padding: 12px; border-radius: 6px; border: 1px solid #1E293B;">
            <div style="font-size: 12px; color: #94a3b8; font-weight: 800;">FRONTEND (PORT 8080)</div>
            <div style="font-size: 22px; font-weight: bold; color: {'#10b981' if frontend_live else '#ef4444'};">{'ONLINE' if frontend_live else 'OFFLINE'}</div>
        </div>
        <div style="flex: 1; min-width: 200px; background: #131B2F; padding: 12px; border-radius: 6px; border: 1px solid #1E293B;">
            <div style="font-size: 12px; color: #94a3b8; font-weight: 800;">TOTAL GIT COMMITS</div>
            <div style="font-size: 22px; font-weight: bold; color: #f8fafc;">{total_commits}</div>
        </div>
    </div>
</div>
""", unsafe_allow_html=True)

st.markdown("---")

# ==========================================
# 🗂️ MAIN NAVIGATION TABS (ENLARGED)
# ==========================================
tab_service, tab_ai, tab_archive, tab_git = st.tabs([
    "⚡ Service Controls", 
    "🤖 AI Sub-Suite", 
    "🕒 Archival Launchpad", 
    "🐙 Version Control"
])

# ------------------------------------------
# TAB 1: SERVICE CONTROLS
# ------------------------------------------
with tab_service:
    st.info("💡 **What this tab does:** Starts or stops your local web app frontend and Python backend servers.")
    st.header("⚡ Service Control Center")
    col_back, col_front = st.columns(2)

    with col_back:
        st.subheader("🐍 Python Backend Server")
        if backend_live:
            st.success("🟢 BACKEND CONNECTION LIVE")
            if st.button("🔴 Stop Backend Server", key="stop_back", use_container_width=True, help="Click here to immediately shut down the Python API server on Port 5001."):
                subprocess.run("lsof -t -i:5001 | xargs kill -9", shell=True)
                st.rerun()
        else:
            st.error("🔴 BACKEND STATUS DOWN")
            if backend_script:
                if st.button("🟢 Start Backend Server", key="start_back", use_container_width=True, help="Click here to boot the Python API server on Port 5001."):
                    subprocess.Popen(["python3", backend_script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    st.toast("Starting Python Engine...", icon="🚀")
                    st.rerun()
            else:
                st.warning("No backend script found.")

    with col_front:
        st.subheader("⚛️ React / HTML Frontend Interface")
        if frontend_live:
            st.success("🟢 FRONTEND COMPILER RUNNING")
            st.info("🔗 Open in browser: http://localhost:8080")
            if st.button("🔴 Stop Frontend Server", key="stop_front", use_container_width=True, help="Click here to shut down the web preview server on Port 8080."):
                subprocess.run("lsof -t -i:8080 | xargs kill -9", shell=True)
                st.rerun()
        else:
            st.error("🔴 FRONTEND COMPILER OFFLINE")
            if frontend_dir and frontend_type == "react":
                if st.button("🟢 Launch React Server", key="start_front", use_container_width=True, help="Click here to start the web app frontend compiler on Port 8080."):
                    subprocess.Popen(["npm", "run", "dev"], cwd=frontend_dir, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    st.toast("Launching Vite Compiler...", icon="⚡")
                    st.rerun()

# ------------------------------------------
# TAB 2: AI DEVELOPER SUB-SUITE
# ------------------------------------------
with tab_ai:
    st.info("💡 **What this tab does:** Pick any file in your project, view its code, and create AI prompts with pre-packaged safeguards.")
    st.header("🤖 AI Developer Sub-Suite")

    project_files = get_project_files(st.session_state.target_dir)
    
    if project_files:
        selected_file = st.selectbox("📄 Select Project File to Inspect:", project_files, help="Hover over file choices to select which code file to inspect or edit.")
        full_file_path = os.path.join(st.session_state.target_dir, selected_file)
        
        col_preview, col_prompt = st.columns([1, 1])
        
        with col_preview:
            st.subheader("📖 Live Code Preview")
            try:
                with open(full_file_path, "r", encoding="utf-8") as f:
                    file_code = f.read()
                st.code(file_code[:3000] + ("\n... [truncated]" if len(file_code) > 3000 else ""), language=selected_file.split('.')[-1])
            except Exception as e:
                st.error(f"Could not read file: {e}")

        with col_prompt:
            st.subheader("💬 AI Prompt Generator")
            prompt_text = st.text_area("Type instructions for what you want changed:", height=150, placeholder="e.g. Add a new dark mode toggle button...", help="Type what you want Gemini to build or fix.")
            
            st.success("🛡️ **Auto-Appended Safeguards:**\n"
                       "• Preserves preview ports (8080/5001)\n"
                       "• Enforces Arial typography\n"
                       "• Operates under $0 Free Tier Limit")
            
            if st.button("📋 Generate Copy-Paste Prompt", use_container_width=True, help="Click to bundle your instruction with hardcoded safety rules ready to copy into VS Code Continue."):
                full_prompt = (
                    f"Selected File: @{selected_file}\n"
                    f"Task: {prompt_text}\n"
                    f"Mandatory Rules: Do not alter preview ports (8080/5001). Enforce Arial font stack in CSS. Keep components modular."
                )
                st.code(full_prompt, language="text")
                st.toast("Copy prompt above into VS Code Continue!", icon="✅")

# ------------------------------------------
# TAB 3: ARCHIVAL LAUNCHPAD
# ------------------------------------------
with tab_archive:
    st.info("💡 **What this tab does:** Mount older versions of your app to test them, or export cold-storage ZIP backups.")
    st.header("🕒 Historical Launchpad & Cold Archive")
    if os.path.exists(history_dir):
        backups = [d for d in os.listdir(history_dir) if os.path.isdir(os.path.join(history_dir, d))]
        backups.sort(reverse=True)
        
        selected_backup = st.selectbox("Choose Historical Version:", ["Active Workspace (Main Build)"] + backups, help="Select an archived build folder to preview older code.")
        
        col_m1, col_m2 = st.columns(2)
        with col_m1:
            if selected_backup == "Active Workspace (Main Build)":
                if st.button("🔄 Reset to Active Workspace", use_container_width=True, help="Return to the main active development folder."):
                    if is_port_open(5001): subprocess.run("lsof -t -i:5001 | xargs kill -9", shell=True)
                    if is_port_open(8080): subprocess.run("lsof -t -i:8080 | xargs kill -9", shell=True)
                    st.session_state.target_dir = active_dir
                    st.session_state.target_name = "Active Workspace (Main Build)"
                    st.rerun()
            else:
                if st.button("🚀 Mount & Preview Version", use_container_width=True, help="Switch dashboard focus to run and inspect this archived build."):
                    if is_port_open(5001): subprocess.run("lsof -t -i:5001 | xargs kill -9", shell=True)
                    if is_port_open(8080): subprocess.run("lsof -t -i:8080 | xargs kill -9", shell=True)
                    st.session_state.target_dir = os.path.join(history_dir, selected_backup)
                    st.session_state.target_name = f"Archive Preview: {selected_backup}"
                    st.rerun()

    st.markdown("---")
    st.header("💾 Export Cold-Storage Backup")
    desc = st.text_input("Backup Folder Label:", placeholder="e.g. pre-ai-overhaul-baseline", help="Enter a name for this backup archive before making major changes.")
    if st.button("📦 Create Cold Archive Export", use_container_width=True, help="Click here to execute backup.sh and store a full backup zip in HISTORICAL_BUILDS."):
        if desc:
            sh_path = os.path.join(base_dir, "backup.sh")
            res = subprocess.run(['bash', sh_path, desc], capture_output=True, text=True)
            if res.returncode == 0:
                st.success("Backup archive created successfully!")
                st.rerun()

# ------------------------------------------
# TAB 4: VERSION CONTROL
# ------------------------------------------
with tab_git:
    st.info("💡 **What this tab does:** Secure your code changes locally (Commit) or push them to GitHub.")
    st.header("🐙 Git Version Control Engine")
    git_target = active_dir if st.session_state.target_dir == active_dir else base_dir
    try:
        status_check = subprocess.run(["git", "status"], cwd=git_target, capture_output=True, text=True)
        st.text_area("Modified Files Ledger:", status_check.stdout, height=150, help="Shows all modified, newly added, or deleted files in your folder.")
        
        commit_msg = st.text_input("Commit Summary Note:", placeholder="e.g. Enlarged tab buttons and added tooltips to dashboard", help="Type a short note describing what you changed.")
        col_c1, col_c2 = st.columns(2)
        with col_c1:
            if st.button("🔒 Commit Snapshot Locally", use_container_width=True, help="Click to lock in your current code state into Git. Safe checkpoint!"):
                if commit_msg:
                    subprocess.run(["git", "add", "."], cwd=git_target)
                    subprocess.run(["git", "commit", "-m", commit_msg], cwd=git_target)
                    st.success("Snapshot locked in locally!")
                    st.rerun()
        with col_c2:
            if st.button("📤 Sync to GitHub Cloud", use_container_width=True, help="Click to push your local commits to your remote GitHub repository backup."):
                push_res = subprocess.run(["git", "push"], cwd=git_target, capture_output=True, text=True)
                if push_res.returncode == 0:
                    st.success("Synchronized with GitHub cloud repository!")
                else:
                    st.error("Push failed. Check internet or token settings.")
    except Exception as e:
        st.error(f"Git module error: {e}")