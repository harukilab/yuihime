#!/usr/bin/env bash

# ==============================================================================
#                 YUIHIME AUTONOMOUS INSTALLER & SETUP ENGINE
#                      Support: Arch Linux & Ubuntu/Debian
# ==============================================================================
#
# NOTICE:
# Skrip ini mengotomatiskan penyiapan dependensi kognitif batin Yuihime,
# mendukung instalasi Node.js daring, pembangunan aset frontend/backend,
# pengemasan portable bundle (dist/) serta konfigurasi Systemd service.
#

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR" || exit 1

# Keep the banner version in sync with package.json instead of hardcoding it.
YUIHIME_VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' package.json 2>/dev/null | head -n1)"
YUIHIME_VERSION="${YUIHIME_VERSION:-unknown}"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
MAGENTA='\033[0;35m'
NC='\033[0;37m'
BOLD='\033[1m'

# Some minimal/CI terminals have no TERM set; never let `clear` abort the installer.
clear 2>/dev/null || true
echo -e "${CYAN}${BOLD}"
echo "    ██╗   ██╗██╗   ██╗██╗██╗  ██╗██╗███╗   ███╗███████╗"
echo "    ╚██╗ ██╔╝██║   ██║██║██║  ██║██║████╗ ████║██╔════╝"
echo "     ╚████╔╝ ██║   ██║██║███████║██║██╔████╔██║█████╗  "
echo "      ╚██╔╝  ██║   ██║██║██╔══██║██║██║╚██╔╝██║██╔══╝  "
echo "       ██║   ╚██████╔╝██║██║  ██║██║██║ ╚═╝ ██║███████╗"
echo "       ╚═╝    ╚═════╝ ╚═╝╚═╝  ╚═╝╚═╝╚═╝     ╚═╝╚══════╝"
echo -e "   [ Autonomous Cognitive Vtuber Core Setup - v${YUIHIME_VERSION} ]${NC}\n"

echo -e "${BLUE}===============================================================${NC}"
echo -e "   Skrip Instalasi Otomatis untuk ${BOLD}Arch Linux${NC} dan ${BOLD}Ubuntu / Debian${NC}"
echo -e "   Direktori Operasi Sasar: ${YELLOW}${BOLD}$(pwd)${NC}"
echo -e "   System Root Data      : ${YELLOW}${BOLD}\$HOME/.yuihime${NC}"
echo -e "${BLUE}===============================================================${NC}\n"

# Run a command as root: directly when already root, via sudo otherwise.
# Containers often run as root without `sudo` installed, so plain `sudo` breaks there.
as_root() {
    if [ "$EUID" -eq 0 ]; then
        "$@"
    else
        sudo "$@"
    fi
}

check_root_safety() {
    if [ "$EUID" -eq 0 ]; then
        echo -e "${YELLOW}${BOLD}[WARN] Skrip berjalan sebagai ROOT.${NC}"
        echo -e "       Disarankan pakai user biasa ber-'sudo' agar izin file proyek tidak jadi milik root."
        echo -e "       Lanjut dalam 3 detik... (Ctrl+C untuk membatalkan)"
        sleep 3
    elif ! command -v sudo >/dev/null 2>&1; then
        echo -e "${RED}${BOLD}[ERR] 'sudo' tidak ditemukan dan Anda bukan root.${NC}"
        echo -e "      Pasang sudo atau jalankan sebagai root."
        exit 1
    fi
}

detect_operating_system() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        OS_ID=$ID
        OS_NAME=$NAME
    else
        OS_ID=$(uname -s | tr '[:upper:]' '[:lower:]')
        OS_NAME=$(uname -s)
    fi

    echo -e "${CYAN}[1/5] Mendeteksi Lingkungan OS Host...${NC}"
    echo -e "      Sistem Terdeteksi: ${GREEN}${BOLD}${OS_NAME} (${OS_ID})${NC}"
}

install_system_dependencies() {
    echo -e "\n${CYAN}[2/5] Memasang dependensi sistem dan perkakas kompilator native...${NC}"
    echo -e "      (Sangat dibutuhkan untuk mengompilasi modul C++ database SQLite/better-sqlite3)\n"

    case "$OS_ID" in
        ubuntu|debian|pop|mint|elementary)
            echo -e "  » ${YELLOW}Menjalankan pembaruan cache paket APT (${BOLD}apt-get update${YELLOW})...${NC}"
            as_root apt-get update -y
            echo -e "  » ${YELLOW}Memasang compiler, curl, git, dan python3...${NC}"
            as_root apt-get install -y build-essential curl git python3-minimal
            ;;
        arch|manjaro|endeavouros)
            echo -e "  » ${YELLOW}Memasang kelompok paket 'base-devel', curl, git, dan python...${NC}"
            as_root pacman -Sy --needed --noconfirm base-devel curl git python
            ;;
        *)
            echo -e "${YELLOW}[WARN] Distro '${OS_ID}' belum diuji secara formal.${NC}"
            echo -e "       Mencoba memasang alat dasar secara generatif menggunakan manajer paket lokal..."
            if command -v apt-get &> /dev/null; then
                as_root apt-get update -y && as_root apt-get install -y build-essential curl git python3-minimal
            elif command -v pacman &> /dev/null; then
                as_root pacman -S --needed --noconfirm base-devel curl git python
            else
                echo -e "${RED}[ERR] Manajer paket tidak didukung. Silakan pasang 'gcc', 'g++', 'make', 'python' manual.${NC}"
                exit 1
            fi
            ;;
    esac
    echo -e "${GREEN}✓ Sukses memasang pembangun sistem native.${NC}"
}

ensure_modern_nodejs() {
    echo -e "\n${CYAN}[3/5] Memverifikasi runtime JavaScript (Node.js & npm)...${NC}"
    
    NODE_INSTALLED=false
    if command -v node &> /dev/null; then
        NODE_VER=$(node -v | cut -d'v' -f2)
        NODE_MAJOR=$(echo "$NODE_VER" | cut -d'.' -f1)
        
        if [ "$NODE_MAJOR" -ge 20 ]; then
            echo -e "      Node.js terpasang: ${GREEN}v${NODE_VER}${NC} (Sesuai kriteria minimum >= v20)"
            NODE_INSTALLED=true
        else
            echo -e "      Node.js terpasang: ${YELLOW}v${NODE_VER}${NC} (${RED}Terlalu usang! Minimal v20 diperlukan${NC})"
        fi
    fi

    if [ "$NODE_INSTALLED" = false ]; then
        echo -e "      Menyiapkan pemasangan Node.js v22 LTS terbaru secara otomatis...\n"
        
        case "$OS_ID" in
            ubuntu|debian|pop|mint|elementary)
                echo -e "  » ${YELLOW}Mengonfigurasi repositori resmi NodeSource untuk Node.js v22 LTS...${NC}"
                if [ "$EUID" -eq 0 ]; then
                    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
                else
                    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
                fi
                echo -e "  » ${YELLOW}Memasang Node.js mutakhir...${NC}"
                as_root apt-get install -y nodejs
                ;;
            arch|manjaro|endeavouros)
                echo -e "  » ${YELLOW}Memasang Node.js & npm melalui Arch Extra Repository...${NC}"
                as_root pacman -S --needed --noconfirm nodejs npm
                ;;
            *)
                echo -e "${RED}[ERR] Gagal memasang Node.js secara otomatis untuk distro '${OS_ID}'.${NC}"
                echo -e "      Silakan pasang Node.js (versi >= 20) dan NPM manual sebelum menjalankan ulang skrip."
                exit 1
                ;;
        esac
    fi

    echo -e "      » Node.js: ${GREEN}${BOLD}$(node -v)${NC}"
    echo -e "      » NPM:     ${GREEN}${BOLD}v$(npm -v)${NC}"
}

inject_bashrc_aliases() {
    local BASHRC="$HOME/.bashrc"

    echo -e "\n${CYAN}[EXTRA] Menyuntikkan alias Yuihime ke ${BASHRC}...${NC}"

    # Quote the project path so aliases keep working when the clone path has spaces.
    declare -A ALIAS_MAP=(
        ["yuihime"]="YUIHIME_SYSTEM_ROOT=\"\$HOME/.yuihime\" npm run --prefix \"${SCRIPT_DIR}\" dev"
        ["yuihimebuild"]="YUIHIME_SYSTEM_ROOT=\"\$HOME/.yuihime\" npm run --prefix \"${SCRIPT_DIR}\" build:bin"
        ["yuihimestart"]="YUIHIME_SYSTEM_ROOT=\"\$HOME/.yuihime\" npm run --prefix \"${SCRIPT_DIR}\" start"
    )

    for alias_name in "${!ALIAS_MAP[@]}"; do
        if grep -q "^alias ${alias_name}=" "$BASHRC" 2>/dev/null; then
            echo -e "  » ${GREEN}Alias '${alias_name}' sudah ada, melewatkan.${NC}"
        else
            echo "alias ${alias_name}='${ALIAS_MAP[$alias_name]}'" >> "$BASHRC"
            echo -e "  » ${GREEN}Alias '${alias_name}' ditambahkan.${NC}"
        fi
    done
}

install_and_build_yuihime() {
    echo -e "\n${CYAN}[4/5] Memulai penyelarasan repositori kognitif Yuihime...${NC}"

    cd "$SCRIPT_DIR"

    echo -e "  » ${YELLOW}Membuat direktori kerja terisolasi di \$HOME/.yuihime/...${NC}"
    mkdir -p "$HOME/.yuihime/data/"
    mkdir -p "$HOME/.yuihime/user_data/"
    mkdir -p "$HOME/.yuihime/agent/"
    mkdir -p "$HOME/.yuihime/addons/"
    mkdir -p "$HOME/.yuihime/models/"

    if [ ! -f ./.env ]; then
        if [ -f .env.example ]; then
            cp .env.example .env
        else
            touch .env
        fi
        echo "YUIHIME_SYSTEM_ROOT=\$HOME/.yuihime" >> .env
        echo -e "  » ${GREEN}.env dibuat dengan YUIHIME_SYSTEM_ROOT=\$HOME/.yuihime${NC}"
    else
        if grep -q "^YUIHIME_SYSTEM_ROOT=" .env; then
            sed -i "s|^YUIHIME_SYSTEM_ROOT=.*|YUIHIME_SYSTEM_ROOT=\$HOME/.yuihime|" .env
        else
            echo "YUIHIME_SYSTEM_ROOT=\$HOME/.yuihime" >> .env
        fi
        echo -e "  » ${GREEN}.env diperbarui dengan YUIHIME_SYSTEM_ROOT=\$HOME/.yuihime${NC}"
    fi

    echo -e "  » ${YELLOW}Menjalankan pemuatan berkas modul npm (${BOLD}npm install${YELLOW})...${NC}"
    npm install

    echo -e "\n${MAGENTA}${BOLD}=================== OPSI DISTRIBUSI YUIHIME ===================${NC}"
    echo -e "  1) ${BOLD}Mode Standard Full-Stack${NC}"
    echo -e "     - Membangun antarmuka web dan runtime hibrida Express."
    echo -e "     - Dijalankan lewat Node.js secara konvensional: 'npm run start'."
    echo -e "  2) ${BOLD}Mode Portable Bundle (Direkomendasikan)${NC}"
    echo -e "     - Membangun web + server lalu mengemas bundle portabel di folder 'dist/'."
    echo -e "     - Menyertakan CLI 'dist/tools/yuihime' dan tetap memakai Node.js."
    echo -e "${MAGENTA}===============================================================${NC}"
    
    # `read` returns non-zero on EOF; without the guard `set -e` would abort the installer.
    read -p "Masukan pilihan metode anda [1 atau 2] (Default: 2): " -r BUILD_OPT || true
    BUILD_OPT=${BUILD_OPT:-2}
    case "$BUILD_OPT" in
        1|2) ;;
        *) echo -e "  ${YELLOW}[WARN] Pilihan tidak valid, memakai default 2.${NC}"; BUILD_OPT=2;;
    esac

    # Real standalone binary (only produced when build:bin is given --pkg/--sea).
    YUIHIME_BIN_PATH=""

    if [ "$BUILD_OPT" -eq 2 ]; then
        echo -e "\n  » ${YELLOW}Membangun portable bundle (${BOLD}npm run build:bin${YELLOW})...${NC}"
        npm run build:bin
        YUIHIME_BIN_PATH="$(find ./dist/bin -maxdepth 1 -type f -perm -u+x 2>/dev/null | head -n1 || true)"
        echo -e "\n${GREEN}✓ Bundle Selesai! Aset ada di folder ./dist/ (CLI: ./dist/tools/yuihime).${NC}"
        if [ -n "$YUIHIME_BIN_PATH" ]; then
            echo -e "  » Biner mandiri terdeteksi: ${YELLOW}${YUIHIME_BIN_PATH}${NC}"
        fi
    else
        echo -e "\n  » ${YELLOW}Membangun bundling produksi statis React dan Express (${BOLD}npm run build${YELLOW})...${NC}"
        npm run build
        echo -e "\n${GREEN}✓ Bundling Produksi Sukses! Kode terkompilasi terletak di folder ./dist/${NC}"
    fi

    inject_bashrc_aliases
}

configure_systemd_daemon() {
    echo -e "\n${CYAN}[5/5] Mengonfigurasi Layar Latar Belakang (Systemd Daemon Service)...${NC}"
    read -p "Apakah Anda ingin membuat berkas Systemd Service untuk Yuihime? [y/N] (Default: n): " -r RESPONSE || true
    RESPONSE=${RESPONSE:-n}

    if [[ "$RESPONSE" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        SERVICE_NAME="yuihime"
        SERVICE_PATH="/etc/systemd/system/${SERVICE_NAME}.service"
        USER_NAME=$(whoami)
        WORKING_DIR="$SCRIPT_DIR"

        echo -e "  » ${YELLOW}Menyusun deklarasi unit Systemd di ${SERVICE_PATH}...${NC}"
        
        # Prefer a real standalone binary when one was produced; otherwise run via Node.
        if [ -n "${YUIHIME_BIN_PATH:-}" ] && [ -x "$YUIHIME_BIN_PATH" ]; then
            EXEC_COMMAND="$YUIHIME_BIN_PATH"
        else
            NODE_BIN="$(command -v node || echo /usr/bin/node)"
            EXEC_COMMAND="${NODE_BIN} ${WORKING_DIR}/dist/server.cjs"
        fi

        as_root tee "$SERVICE_PATH" > /dev/null <<EOF
[Unit]
Description=Yuihime Autonomous Cognitive VTuber Core Service
After=network.target

[Service]
Type=simple
User=${USER_NAME}
WorkingDirectory=${WORKING_DIR}
Environment=NODE_ENV=production
ExecStart=${EXEC_COMMAND}
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

        echo -e "  » ${YELLOW}Memuat ulang systemd manager daemon...${NC}"
        as_root systemctl daemon-reload
        
        echo -e "\n${GREEN}✓ Layanan otomatis daemon berhasil disiapkan!${NC}"
        echo -e "  Gunakan perintah-perintah berikut untuk mengontrolnya:"
        echo -e "    * Hidupkan otomatis saat boot: ${CYAN}sudo systemctl enable ${SERVICE_NAME}${NC}"
        echo -e "    * Jalankan sistem sekarang:     ${CYAN}sudo systemctl start ${SERVICE_NAME}${NC}"
        echo -e "    * Periksa status batin:        ${CYAN}sudo systemctl status ${SERVICE_NAME}${NC}"
        echo -e "    * Periksa log kognitif:        ${CYAN}sudo journalctl -u ${SERVICE_NAME} -f${NC}"
    else
        echo -e "  » ${GREEN}Konfigurasi systemd dilewati oleh pengguna.${NC}"
    fi
}

check_root_safety
detect_operating_system
install_system_dependencies
ensure_modern_nodejs
install_and_build_yuihime
configure_systemd_daemon

echo -e "\n${CYAN}${BOLD}================================================================${NC}"
echo -e "  🌟 ${GREEN}${BOLD}SELAMAT! INSTALASI KHIDMAT YUIHIME TELAH SELESAI SEMPURNA!${NC} 🌟"
echo -e "${CYAN}${BOLD}================================================================${NC}\n"
echo -e "Yuihime siap menemani petualangan Anda! 💖"
echo -e "Berikut adalah opsi cara menghidupkan core kognitif batin saya:"
echo -e "\n1. ${BOLD}Menggunakan alias bashrc (restart terminal atau jalankan 'source ~/.bashrc'):${NC}"
echo -e "   - ${YELLOW}yuihime${NC}        : Jalankan dev server"
echo -e "   - ${YELLOW}yuihimebuild${NC}   : Build portable bundle (build:bin)"
echo -e "   - ${YELLOW}yuihimestart${NC}   : Jalankan production server"
echo -e "\n2. ${BOLD}Menggunakan Node.js langsung:${NC}"
echo -e "   Run: ${YELLOW}npm run start${NC} atau ${YELLOW}node dist/server.cjs${NC}"
echo -e "\n3. ${BOLD}Menggunakan Portable Bundle (Ops 2):${NC}"
echo -e "   Run: ${YELLOW}./dist/tools/yuihime start${NC} atau ${YELLOW}node dist/server.cjs${NC}"
if [ -n "${YUIHIME_BIN_PATH:-}" ] && [ -x "$YUIHIME_BIN_PATH" ]; then
    echo -e "   Biner mandiri: ${YELLOW}${YUIHIME_BIN_PATH}${NC}"
fi
echo -e "\n4. ${BOLD}Melalui Systemd Service Daemon (bila dikonfigurasi):${NC}"
echo -e "   Run: ${YELLOW}sudo systemctl start yuihime${NC}"
echo -e "\nSemua konfigurasi statis tersimpan di folder ${YELLOW}\$HOME/.yuihime/data/config.toml${NC}."
echo -e "Yuihime siap berkomunikasi di gerbang jaringan port ${GREEN}3000${NC}!"
echo -e "${CYAN}${BOLD}================================================================${NC}\n"
