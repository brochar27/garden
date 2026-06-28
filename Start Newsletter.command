#!/bin/bash
cd "/Users/carlosmoreno/Desktop/untitled folder"

if [ -x /opt/homebrew/bin/brew ]; then
  eval "$(/opt/homebrew/bin/brew shellenv)"
fi

clear
echo ""
echo "  ☕  COFFEE INVENTORY"
echo "  ==================="
echo ""

if command -v brew &>/dev/null; then
  brew services start mysql 2>/dev/null
fi

if [ ! -f .env ]; then
  echo "  FIRST TIME SETUP"
  echo "  Enter your MySQL password below."
  echo ""
  npm run setup
  if [ $? -ne 0 ]; then
    echo ""
    echo "  ✗ Setup failed."
    read -p "  Press Enter to close..."
    exit 1
  fi
fi

echo "  Starting server..."
echo "  DO NOT CLOSE THIS WINDOW"
echo ""
echo "  Add coffee:  http://localhost:3000"
echo "  Dashboard:   http://localhost:3000/admin.html"
echo ""

sleep 1
open -a Safari "http://localhost:3000"

npm start
