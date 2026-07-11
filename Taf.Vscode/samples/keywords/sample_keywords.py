"""示例自定义关键字库 — 由 project.json keywords.customLibraries 加载。"""

from robot.api.deco import keyword


@keyword("Sample Hello")
def sample_hello(name: str = "TAF") -> str:
    """向控制台输出问候并返回消息。"""
    message = f"Hello, {name}!"
    print(message)
    return message


@keyword("Sample Add")
def sample_add(a: float, b: float) -> float:
    """两数相加。"""
    return a + b
