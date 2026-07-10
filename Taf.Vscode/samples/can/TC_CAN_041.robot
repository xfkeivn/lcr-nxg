*** Settings ***
    Documentation        验证 gateway.dbc 中 TransMsg.GearPosition（挡位）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TransMsg.GearPosition 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TransMsg.GearPosition（挡位）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_041] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TransMsg (0x109)
    [Teardown]    Log    [TC_CAN_041] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TransMsg.GearPosition
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TransMsg}    ${CAN.Gateway.TransMsg.GearPosition}    >= 0
    Log    CAN.Gateway.TransMsg.GearPosition 断言通过: >= 0

*** Keywords ***
