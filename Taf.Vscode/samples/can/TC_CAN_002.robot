*** Settings ***
    Documentation        验证 gateway.dbc 中 EngineMsg.EngineTemp（冷却液温度）信号值 >= -40
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN EngineMsg.EngineTemp 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 EngineMsg.EngineTemp（冷却液温度）信号值 >= -40
    [Setup]    Run Keywords    Log    [TC_CAN_002] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / EngineMsg (0x100)
    [Teardown]    Log    [TC_CAN_002] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.EngineMsg.EngineTemp
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineTemp}    >= -40
    Log    CAN.Gateway.EngineMsg.EngineTemp 断言通过: >= -40

*** Keywords ***
