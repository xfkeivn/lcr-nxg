*** Settings ***
    Documentation        验证 gateway.dbc 中 EngineMsg.ThrottlePos（节气门开度）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN EngineMsg.ThrottlePos 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 EngineMsg.ThrottlePos（节气门开度）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_004] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / EngineMsg (0x100)
    [Teardown]    Log    [TC_CAN_004] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.EngineMsg.ThrottlePos
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.ThrottlePos}    >= 0
    Log    CAN.Gateway.EngineMsg.ThrottlePos 断言通过: >= 0

*** Keywords ***
