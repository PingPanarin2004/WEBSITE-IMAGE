"""Run the XAMPP MySQL suite from Python 3 without additional packages."""
import os
from pathlib import Path
import shutil
import subprocess
import sys


if __name__ == "__main__":
    php = os.environ.get("PHOTOSORT_PHP", r"C:\xampp\php\php.exe")
    if not Path(php).is_file():
        php = shutil.which("php")
    if not php:
        sys.exit("Set PHOTOSORT_PHP to the path of XAMPP php.exe.")
    sys.exit(subprocess.call([php, str(Path(__file__).with_suffix(".php"))]))
