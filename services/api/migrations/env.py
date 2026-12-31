from alembic import context
from app.db import Base, engine

with engine.connect() as c:
    context.configure(connection=c, target_metadata=Base.metadata, render_as_batch=c.dialect.name == "sqlite", compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
