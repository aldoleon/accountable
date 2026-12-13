"""`python -m accountable` runs the API on 127.0.0.1 at the configured port."""

import uvicorn

from accountable import config
from accountable.app import create_app


def main() -> None:
    uvicorn.run(create_app(), host="127.0.0.1", port=config.api_port(), log_level="info")


if __name__ == "__main__":
    main()
