*** Settings ***
    Documentation        验证 gateway.dbc 中 DiagMsg.CommActive（通信激活）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DiagMsg.CommActive 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DiagMsg.CommActive（通信激活）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_099] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DiagMsg (0x117)
    [Teardown]    Log    [TC_CAN_099] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DiagMsg.CommActive
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DiagMsg}    ${CAN.Gateway.DiagMsg.CommActive}    >= 0
    Log    CAN.Gateway.DiagMsg.CommActive 断言通过: >= 0

*** Keywords ***
