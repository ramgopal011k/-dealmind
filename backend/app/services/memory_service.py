from ..schemas.interaction import Interaction


MAX_INTERACTIONS = 20


def original_history(history: list[Interaction]) -> list[Interaction]:
    """Use recent original records as context while external memory is unconfigured."""
    remaining_bytes = 60_000
    selected = []
    for interaction in reversed(history[-MAX_INTERACTIONS:]):
        remaining_bytes -= len(interaction.content.encode("utf-8"))
        if remaining_bytes < 0:
            break
        selected.append(interaction)
    return list(reversed(selected))
