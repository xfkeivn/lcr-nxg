*** Settings ***
    Documentation        验证 gateway.dbc 中 AirbagMsg.CrashDetected（碰撞检测）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN AirbagMsg.CrashDetected 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 AirbagMsg.CrashDetected（碰撞检测）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_080] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / AirbagMsg (0x112)
    [Teardown]    Log    [TC_CAN_080] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.AirbagMsg.CrashDetected
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.AirbagMsg}    ${CAN.Gateway.AirbagMsg.CrashDetected}    >= 0
    Log    CAN.Gateway.AirbagMsg.CrashDetected 断言通过: >= 0

*** Keywords ***
