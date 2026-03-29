#!/bin/bash
# IELTS English Clock - Startup Script

cd "$(dirname "$0")"

# Activate virtual environment
source ../../English_clock/bin/activate

# Start the application
echo "🚀 Starting IELTS English Clock Tracker..."
python app.py
