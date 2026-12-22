from setuptools import setup, find_packages

setup(
    name="my-mkdocs-project",
    version="0.1.0",
    packages=find_packages(exclude=["frontend", "backend", "proxy", "discord-n8n-bot"]),
    install_requires=[
        "mkdocs",
        "mkdocs-material",
        "beautifulsoup4",
    ],
)
