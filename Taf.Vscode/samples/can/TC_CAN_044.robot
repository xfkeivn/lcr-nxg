*** Settings ***
    Documentation        验证 gateway.dbc 中 TransMsg.ClutchStatus（离合器状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TransMsg.ClutchStatus 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TransMsg.ClutchStatus（离合器状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_044] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TransMsg (0x109)
    [Teardown]    Log    [TC_CAN_044] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TransMsg.ClutchStatus
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TransMsg}    ${CAN.Gateway.TransMsg.ClutchStatus}    >= 0
    Log    CAN.Gateway.TransMsg.ClutchStatus 断言通过: >= 0

*** Keywords ***
