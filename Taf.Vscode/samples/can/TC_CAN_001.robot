*** Settings ***
    Documentation        验证 gateway.dbc 中 EngineMsg.EngineSpeed（发动机转速）信号值 >= 0
    Library        BuiltIn

*** Variables ***

*** Test Cases ***
CAN EngineMsg.EngineSpeed 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 EngineMsg.EngineSpeed（发动机转速）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_001] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / EngineMsg (0x100)
    [Teardown]    Log    [TC_CAN_001] CAN 信号验证完成
    IF    ${condition}
        Log    CAN.Gateway.EngineMsg.EngineSpeed 断言通过: >= 0
        Log    开始验证 CAN.Gateway.EngineMsg.EngineSpeed
        Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineSpeed}    >= 0
    END

*** Keywords ***
