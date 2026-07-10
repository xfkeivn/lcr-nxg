*** Settings ***
    Documentation        验证 gateway.dbc 中 LightMsg.TurnSignalR（右转向灯）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN LightMsg.TurnSignalR 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 LightMsg.TurnSignalR（右转向灯）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_036] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / LightMsg (0x107)
    [Teardown]    Log    [TC_CAN_036] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.LightMsg.TurnSignalR
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.LightMsg}    ${CAN.Gateway.LightMsg.TurnSignalR}    >= 0
    Log    CAN.Gateway.LightMsg.TurnSignalR 断言通过: >= 0

*** Keywords ***
