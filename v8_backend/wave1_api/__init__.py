from .sqlite_store import sqlite_bp, init_sqlite_schema
from .vault import vault_bp
from .push import push_bp
from .appliance import appliance_bp
from .maps import maps_bp


def register_wave1_blueprints(app):
    init_sqlite_schema()
    app.register_blueprint(sqlite_bp)
    app.register_blueprint(vault_bp)
    app.register_blueprint(push_bp)
    app.register_blueprint(appliance_bp)
    app.register_blueprint(maps_bp)
