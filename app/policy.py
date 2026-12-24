from enum import Enum
from dataclasses import dataclass

class Risk(str, Enum):
    READ_ONLY = "read_only"
    REVERSIBLE = "reversible"
    DESTRUCTIVE = "destructive"

@dataclass(frozen=True)
class ActionSpec:
    action_id: str
    description: str
    risk: Risk
    requires_approval: bool

ACTIONS = {
    "android_reboot": ActionSpec("android_reboot", "إعادة تشغيل Android", Risk.REVERSIBLE, True),
    "android_transfer": ActionSpec("android_transfer", "نقل ملفات من هاتف Android إلى هاتف آخر أو إلى الكمبيوتر أو USB", Risk.REVERSIBLE, True),
}

def permitted_without_approval(action_id: str) -> bool:
    spec = ACTIONS.get(action_id)
    return bool(spec and spec.risk == Risk.READ_ONLY and not spec.requires_approval)

def approval_required(action_id: str) -> bool:
    spec = ACTIONS.get(action_id)
    return bool(spec and spec.requires_approval)
