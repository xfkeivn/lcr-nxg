*** Settings ***
    Documentation        验证 gateway.dbc 中 WiperMsg.WiperSpeed（雨刮速度）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN WiperMsg.WiperSpeed 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 WiperMsg.WiperSpeed（雨刮速度）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_065] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / WiperMsg (0x10F)
    [Teardown]    Log    [TC_CAN_065] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.WiperMsg.WiperSpeed
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.WiperMsg}    ${CAN.Gateway.WiperMsg.WiperSpeed}    >= 0
    Log    CAN.Gateway.WiperMsg.WiperSpeed 断言通过: >= 0

*** Keywords ***
